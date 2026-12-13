
import { createHmac, timingSafeEqual } from 'node:crypto'

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function validSignature(
  signature: string,
  requestId: string,
  dataId: string,
  secret: string,
): boolean {
  const parts: Record<string, string> = {}

  for (const item of signature.split(',')) {
    const separator = item.indexOf('=')
    if (separator < 0) continue

    const key = item.slice(0, separator).trim()
    const value = item.slice(separator + 1).trim()
    parts[key] = value
  }

  if (!parts.ts || !parts.v1 || !requestId || !dataId) {
    return false
  }

  const manifest =
    `id:${dataId};request-id:${requestId};ts:${parts.ts};`

  const expected = createHmac('sha256', secret)
    .update(manifest)
    .digest()

  try {
    const received = Buffer.from(parts.v1, 'hex')

    return (
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    )
  } catch {
    return false
  }
}

async function mpGet(
  path: string,
  token: string,
): Promise<any> {
  const response = await fetch(
    `https://api.mercadopago.com${path}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!response.ok) {
    throw new Error(`Mercado Pago API: ${response.status}`)
  }

  return response.json()
}

export default async (req: Request): Promise<Response> => {
  try {
    if (req.method !== 'POST') {
      return json({ error: 'Método não permitido.' }, 405)
    }

    // A integração permanece bloqueada na produção nesta fase.
    if (process.env.CONTEXT === 'production') {
      return json({ error: 'Webhook em fase de testes.' }, 403)
    }

    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN
    const supabaseUrl = process.env.VITE_SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SECRET_KEY

    if (!secret || !mpToken || !supabaseUrl || !supabaseKey) {
      return json({ error: 'Configuração incompleta.' }, 500)
    }

    const contentLength = Number(
      req.headers.get('content-length') || 0,
    )

    if (contentLength > 10000) {
      return json({ error: 'Requisição muito grande.' }, 413)
    }

    const rawBody = await req.text()

    if (rawBody.length > 10000) {
      return json({ error: 'Requisição muito grande.' }, 413)
    }

    let body: any

    try {
      body = JSON.parse(rawBody)
    } catch {
      return json({ error: 'JSON inválido.' }, 400)
    }

    const url = new URL(req.url)

    // O data.id da URL é utilizado na validação HMAC.
    const dataId = url.searchParams.get('data.id')

    const signature = req.headers.get('x-signature') || ''
    const requestId = req.headers.get('x-request-id') || ''

    if (
      !dataId ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(dataId)
    ) {
      return json({ error: 'Identificador inválido.' }, 400)
    }

    if (
      !validSignature(signature, requestId, dataId, secret)
    ) {
      return json({ error: 'Assinatura inválida.' }, 401)
    }

    const topic = String(
      body.type || url.searchParams.get('type') || '',
    )

    const eventId = String(
      body.id || `${topic}:${dataId}:${body.action || 'update'}`,
    )

    if (eventId.length > 200) {
      return json({ error: 'Evento inválido.' }, 400)
    }

    const dbHeaders = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
    }

    // Verifica se o evento já foi processado.
    const existingResponse = await fetch(
      `${supabaseUrl}/rest/v1/payment_events?provider_event_id=eq.${encodeURIComponent(eventId)}&select=id`,
      {
        headers: dbHeaders,
        signal: AbortSignal.timeout(15000),
      },
    )

    if (!existingResponse.ok) {
      return json({ error: 'Falha ao consultar eventos.' }, 500)
    }

    const existing = await existingResponse.json()

    if (existing.length > 0) {
      return json({ received: true, duplicate: true })
    }

    let eventDetails: Record<string, unknown> = {}

    if (topic === 'subscription_preapproval') {
      // Consulta o estado real da assinatura.
      const subscription = await mpGet(
        `/preapproval/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      const userId = subscription.external_reference

      if (
        typeof userId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
      ) {
        return json({ error: 'Referência de usuário inválida.' }, 400)
      }

      const statusMap: Record<string, string> = {
        pending: 'pending',
        authorized: 'authorized',
        paused: 'paused',
        cancelled: 'cancelled',
      }

      const status = statusMap[subscription.status]

      if (!status) {
        return json({ error: 'Status não reconhecido.' }, 422)
      }

      const recurring = subscription.auto_recurring
      const frequency = recurring?.frequency
      const frequencyType = recurring?.frequency_type
      const amount = Number(recurring?.transaction_amount)
      const currency = recurring?.currency_id

      let plan: string | null = null

      if (
        frequencyType === 'months' &&
        frequency === 1 &&
        Math.abs(amount - 9.90) < 0.01
      ) {
        plan = 'monthly'
      }

      if (
        frequencyType === 'months' &&
        frequency === 12 &&
        Math.abs(amount - 79.90) < 0.01
      ) {
        plan = 'annual'
      }

      if (!plan || currency !== 'BRL') {
        return json({ error: 'Condições da assinatura inválidas.' }, 422)
      }

      const providerId = String(subscription.id)

      if (providerId !== dataId) {
        return json({ error: 'Identificador da assinatura divergente.' }, 400)
      }

      let periodEnd: string | null = null

      if (status === 'authorized') {
        const nextPayment = subscription.next_payment_date
        const parsedDate = nextPayment
          ? new Date(nextPayment)
          : null

        if (
          !parsedDate ||
          !Number.isFinite(parsedDate.getTime()) ||
          parsedDate.getTime() <= Date.now()
        ) {
          return json({
            error: 'Próxima cobrança ainda não confirmada.',
          }, 422)
        }

        periodEnd = parsedDate.toISOString()
      }

      const saveResponse = await fetch(
        `${supabaseUrl}/rest/v1/subscriptions?on_conflict=external_reference`,
        {
          method: 'POST',
          headers: {
            ...dbHeaders,
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify({
            user_id: userId,
            plan,
            status,
            provider: 'mercadopago',
            provider_preapproval_id: providerId,
            external_reference: userId,
            current_period_end: periodEnd,
            updated_at: new Date().toISOString(),
          }),
          signal: AbortSignal.timeout(15000),
        },
      )

      if (!saveResponse.ok) {
        console.error(
          'Erro ao atualizar assinatura:',
          await saveResponse.text(),
        )

        return json({ error: 'Falha ao atualizar assinatura.' }, 500)
      }

      eventDetails = {
        resource_id: dataId,
        subscription_status: status,
        plan,
      }
    } else if (topic === 'subscription_authorized_payment') {
      // Consulta a cobrança recorrente.
      const charge = await mpGet(
        `/authorized_payments/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      eventDetails = {
        resource_id: dataId,
        charge_status: charge.status || null,
        preapproval_id: charge.preapproval_id || null,
      }
    } else if (topic === 'payment') {
      // Consulta o pagamento real.
      const payment = await mpGet(
        `/v1/payments/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      eventDetails = {
        resource_id: dataId,
        payment_status: payment.status || null,
        payment_id: String(payment.id),
      }
    } else {
      return json({ received: true, ignored: true })
    }

    // Registra o evento. A restrição UNIQUE evita duplicações.
    const eventResponse = await fetch(
      `${supabaseUrl}/rest/v1/payment_events?on_conflict=provider_event_id`,
      {
        method: 'POST',
        headers: {
          ...dbHeaders,
          Prefer: 'resolution=ignore-duplicates,return=minimal',
        },
        body: JSON.stringify({
          provider_event_id: eventId,
          event_type: topic,
          payload: {
            event_id: eventId,
            topic,
            action: body.action || null,
            ...eventDetails,
          },
          processed_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(15000),
      },
    )

    if (!eventResponse.ok) {
      console.error(
        'Erro ao registrar evento:',
        await eventResponse.text(),
      )

      return json({ error: 'Falha ao registrar evento.' }, 500)
    }

    return json({ received: true })
  } catch (error) {
    console.error('Erro no webhook:', error)

    return json({ error: 'Erro interno no webhook.' }, 500)
  }
}
