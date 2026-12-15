
import { createHmac, timingSafeEqual } from 'node:crypto'

type MpObject = Record<string, any>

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

    parts[item.slice(0, separator).trim()] =
      item.slice(separator + 1).trim()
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
  callerId?: string,
): Promise<MpObject> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  }

  if (callerId) {
    headers['X-Caller-Id'] = callerId
  }

  const response = await fetch(
    `https://api.mercadopago.com${path}`,
    {
      headers,
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!response.ok) {
    throw new Error(`Mercado Pago API: ${response.status}`)
  }

  return response.json()
}

function validUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  )
}

function getPlan(subscription: MpObject): 'monthly' | 'annual' | null {
  const recurring = subscription.auto_recurring
  const frequency = Number(recurring?.frequency)
  const frequencyType = recurring?.frequency_type
  const amount = Number(recurring?.transaction_amount)

  if (recurring?.currency_id !== 'BRL') return null

  if (
    frequencyType === 'months' &&
    frequency === 1 &&
    Math.abs(amount - 14.90) < 0.001
  ) {
    return 'monthly'
  }

  if (
    frequencyType === 'months' &&
    frequency === 12 &&
    Math.abs(amount - 119.90) < 0.001
  ) {
    return 'annual'
  }

  return null
}

async function supabaseRpc(
  url: string,
  key: string,
  functionName: string,
  payload: MpObject,
): Promise<any> {
  const response = await fetch(
    `${url}/rest/v1/rpc/${functionName}`,
    {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!response.ok) {
    const details = await response.text()
    console.error('Supabase RPC error:', details)
    throw new Error(`Falha na função ${functionName}.`)
  }

  return response.json()
}

async function saveEvent(
  url: string,
  key: string,
  eventId: string,
  topic: string,
  payload: MpObject,
): Promise<void> {
  const response = await fetch(
    `${url}/rest/v1/payment_events?on_conflict=provider_event_id`,
    {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates,return=minimal',
      },
      body: JSON.stringify({
        provider_event_id: eventId,
        event_type: topic,
        payload,
        processed_at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!response.ok) {
    console.error('Erro ao registrar evento:', await response.text())
    throw new Error('Falha ao registrar evento.')
  }
}

async function updatePaymentState(
  supabaseUrl: string,
  supabaseKey: string,
  paymentId: string,
  paymentStatus: string,
  refundedAmount: number,
  disputeStatus: string | null,
): Promise<any> {
  return supabaseRpc(
    supabaseUrl,
    supabaseKey,
    'update_mp_payment_state',
    {
      p_payment_id: paymentId,
      p_payment_status: paymentStatus,
      p_refunded_amount: refundedAmount,
      p_dispute_status: disputeStatus,
    },
  )
}

export default async (req: Request): Promise<Response> => {
  try {
    if (req.method !== 'POST') {
      return json({ error: 'Método não permitido.' }, 405)
    }

    // Bloqueio obrigatório durante a fase de testes.
    if (process.env.CONTEXT === 'production') {
      return json({ error: 'Webhook em fase de testes.' }, 403)
    }

    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN
    const supabaseUrl = process.env.VITE_SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SECRET_KEY
    const callerId = process.env.MERCADOPAGO_USER_ID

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

    let body: MpObject

    try {
      body = JSON.parse(rawBody)
    } catch {
      return json({ error: 'JSON inválido.' }, 400)
    }

    const url = new URL(req.url)
    const dataId = url.searchParams.get('data.id')

    const signature = req.headers.get('x-signature') || ''
    const requestId = req.headers.get('x-request-id') || ''

    if (
      !dataId ||
      !/^[0-9]{1,30}$/.test(dataId)
    ) {
      return json({ error: 'Identificador inválido.' }, 400)
    }

    if (!validSignature(signature, requestId, dataId, secret)) {
      return json({ error: 'Assinatura inválida.' }, 401)
    }

    const topic = String(
      body.type || url.searchParams.get('type') || '',
    )

    const action = String(body.action || 'update')
    const notificationId = String(body.id || '')

    if (!topic || topic.length > 100) {
      return json({ error: 'Tipo de evento inválido.' }, 400)
    }

    const dbHeaders = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
    }

    // Identificador próprio por notificação.
    const eventId = notificationId
      ? `mp-event:${topic}:${notificationId}`
      : `mp-event:${topic}:${dataId}:${action}`

    if (eventId.length > 200) {
      return json({ error: 'Evento inválido.' }, 400)
    }

    const existingResponse = await fetch(
      `${supabaseUrl}/rest/v1/payment_events?provider_event_id=eq.${encodeURIComponent(eventId)}&select=id`,
      {
        headers: dbHeaders,
        signal: AbortSignal.timeout(15000),
      },
    )

    if (!existingResponse.ok) {
      throw new Error('Falha ao consultar eventos.')
    }

    const existing = await existingResponse.json()

    if (existing.length > 0) {
      return json({ received: true, duplicate: true })
    }

    let eventDetails: MpObject = {}

    // 1. Atualização da assinatura.
    if (topic === 'subscription_preapproval') {
      const subscription = await mpGet(
        `/preapproval/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      const userId = subscription.external_reference

      if (!validUuid(userId)) {
        return json({ error: 'Referência de usuário inválida.' }, 422)
      }

      if (String(subscription.id) !== dataId) {
        return json({ error: 'ID da assinatura divergente.' }, 422)
      }

      const statusMap: Record<string, string> = {
        pending: 'pending',
        authorized: 'authorized',
        paused: 'paused',
        cancelled: 'cancelled',
      }

      const status = statusMap[subscription.status]
      const plan = getPlan(subscription)

      if (!status || !plan) {
        return json({
          error: 'Plano ou status da assinatura inválido.',
        }, 422)
      }

      const existingSubscriptionResponse = await fetch(
        `${supabaseUrl}/rest/v1/subscriptions?provider_preapproval_id=eq.${encodeURIComponent(dataId)}&select=id`,
        {
          headers: dbHeaders,
          signal: AbortSignal.timeout(15000),
        },
      )

      if (!existingSubscriptionResponse.ok) {
        throw new Error('Falha ao consultar assinatura existente.')
      }

      const existingSubscription =
        await existingSubscriptionResponse.json()

      const subscriptionData = {
        user_id: userId,
        plan,
        status,
        provider: 'mercadopago',
        provider_preapproval_id: dataId,
        external_reference: userId,
        updated_at: new Date().toISOString(),
      }

      let saveResponse: Response

      if (existingSubscription.length > 0) {
        saveResponse = await fetch(
          `${supabaseUrl}/rest/v1/subscriptions?provider_preapproval_id=eq.${encodeURIComponent(dataId)}`,
          {
            method: 'PATCH',
            headers: {
              ...dbHeaders,
              Prefer: 'return=minimal',
            },
            body: JSON.stringify(subscriptionData),
            signal: AbortSignal.timeout(15000),
          },
        )
      } else {
        // Não substitui silenciosamente outra assinatura do mesmo usuário.
        const userSubscriptionResponse = await fetch(
          `${supabaseUrl}/rest/v1/subscriptions?external_reference=eq.${encodeURIComponent(userId)}&select=id`,
          {
            headers: dbHeaders,
            signal: AbortSignal.timeout(15000),
          },
        )

        if (!userSubscriptionResponse.ok) {
          throw new Error('Falha ao consultar assinatura do usuário.')
        }

        const userSubscriptions = await userSubscriptionResponse.json()

        if (userSubscriptions.length > 0) {
          return json({
            error: 'Usuário já possui uma assinatura registrada. Revisão necessária.',
          }, 409)
        }

        saveResponse = await fetch(
          `${supabaseUrl}/rest/v1/subscriptions`,
          {
            method: 'POST',
            headers: {
              ...dbHeaders,
              Prefer: 'return=minimal',
            },
            body: JSON.stringify({
              ...subscriptionData,
              current_period_end: null,
            }),
            signal: AbortSignal.timeout(15000),
          },
        )
      }

      if (!saveResponse.ok) {
        console.error(
          'Erro ao salvar assinatura:',
          await saveResponse.text(),
        )
        throw new Error('Falha ao salvar assinatura.')
      }

      eventDetails = {
        resource_id: dataId,
        subscription_status: status,
        plan,
      }
    }

    // 2. Cobrança recorrente: confirma a fatura e o pagamento associado.
    else if (topic === 'subscription_authorized_payment') {
      const charge = await mpGet(
        `/authorized_payments/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      if (String(charge.id) !== dataId) {
        return json({ error: 'ID da cobrança divergente.' }, 422)
      }

      const paymentId = String(charge.payment?.id || '')

      if (!/^[0-9]{1,30}$/.test(paymentId)) {
        // Cobrança sem pagamento associado ainda não libera Premium.
        return json({
          received: true,
          pending: true,
          reason: 'Cobrança ainda sem pagamento associado.',
        })
      }

      const payment = await mpGet(
        `/v1/payments/${encodeURIComponent(paymentId)}`,
        mpToken,
      )

      const preapprovalId = String(charge.preapproval_id || '')

      if (!preapprovalId) {
        return json({ error: 'Assinatura da cobrança não identificada.' }, 422)
      }

      const subscription = await mpGet(
        `/preapproval/${encodeURIComponent(preapprovalId)}`,
        mpToken,
      )

      const userId = subscription.external_reference
      const plan = getPlan(subscription)

      if (!validUuid(userId) || !plan) {
        return json({ error: 'Usuário ou plano inválido.' }, 422)
      }

      const expectedAmount = plan === 'monthly' ? 14.90 : 119.90

      if (
        charge.currency_id !== 'BRL' ||
        payment.currency_id !== 'BRL' ||
        Math.abs(Number(charge.transaction_amount) - expectedAmount) >= 0.001 ||
        Math.abs(Number(payment.transaction_amount) - expectedAmount) >= 0.001
      ) {
        return json({ error: 'Valor ou moeda da cobrança inválidos.' }, 422)
      }

      if (
        String(subscription.id) !== preapprovalId ||
        String(payment.id) !== paymentId
      ) {
        return json({ error: 'Vínculo da cobrança inválido.' }, 422)
      }

      // Somente pagamento aprovado cria direito Premium.
      if (payment.status === 'approved') {
        const paidAt = payment.date_approved || payment.date_created

        if (!paidAt || !Number.isFinite(new Date(paidAt).getTime())) {
          return json({ error: 'Data de aprovação inválida.' }, 422)
        }

        const result = await supabaseRpc(
          supabaseUrl,
          supabaseKey,
          'process_mp_approved_payment',
          {
            p_event_id: `mp-payment:${paymentId}`,
            p_event_type: 'subscription_authorized_payment',
            p_payload: {
              notification_id: notificationId || null,
              charge_id: dataId,
              payment_id: paymentId,
              preapproval_id: preapprovalId,
              payment_status: payment.status,
            },
            p_user_id: userId,
            p_plan: plan,
            p_status: subscription.status,
            p_preapproval_id: preapprovalId,
            p_payment_id: paymentId,
            p_amount: Number(payment.transaction_amount),
            p_paid_at: new Date(paidAt).toISOString(),
          },
        )

        eventDetails = {
          charge_id: dataId,
          payment_id: paymentId,
          payment_status: payment.status,
          entitlement_created: result,
          plan,
        }
      } else {
        eventDetails = {
          charge_id: dataId,
          payment_id: paymentId,
          payment_status: payment.status || null,
          entitlement_created: false,
        }
      }
    }

    // 3. Atualizações de pagamento, incluindo reembolsos e disputas.
    else if (topic === 'payment') {
      const payment = await mpGet(
        `/v1/payments/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      const paymentId = String(payment.id)

      if (paymentId !== dataId) {
        return json({ error: 'ID do pagamento divergente.' }, 422)
      }

      const refundedAmount = Number(
        payment.transaction_amount_refunded || 0,
      )

      if (
        !Number.isFinite(refundedAmount) ||
        refundedAmount < 0
      ) {
        return json({ error: 'Valor reembolsado inválido.' }, 422)
      }

      let paymentStatus: string

      if (
  !['approved', 'refunded', 'charged_back', 'in_mediation']
    .includes(payment.status)
) {
  eventDetails = {
    payment_id: paymentId,
    payment_status: payment.status,
    ignored: true,
  }
} else {
  
const paymentStatus = payment.status as 'approved' | 'refunded' | 'charged_back' | 'in_mediation'
  const result = await updatePaymentState(
    supabaseUrl,
    supabaseKey,
    paymentId,
    paymentStatus,
    refundedAmount,
    payment.status === 'in_mediation' ? 'open' : null,
  )

  eventDetails = {
    payment_id: paymentId,
    payment_status: payment.status,
    refunded_amount: refundedAmount,
    entitlement_updated: result,
  }
}
    }

    // 4. Contestações: consulta o resultado real na API.
    else if (topic === 'topic_chargebacks_wh') {
      if (!callerId || !/^[0-9]{1,30}$/.test(callerId)) {
        throw new Error('MERCADOPAGO_USER_ID não configurado corretamente.')
      }

      const chargeback = await mpGet(
        `/v1/chargebacks/${encodeURIComponent(dataId)}`,
        mpToken,
        callerId,
      )

      if (String(chargeback.id) !== dataId) {
        return json({ error: 'ID da contestação divergente.' }, 422)
      }

      const paymentIds = Array.isArray(chargeback.payments)
        ? chargeback.payments.map(String)
        : chargeback.payment_id
          ? [String(chargeback.payment_id)]
          : []

      if (paymentIds.length === 0) {
        return json({ error: 'Pagamento da contestação não identificado.' }, 422)
      }

      const coverage = chargeback.coverage_applied

      const disputeStatus =
        coverage === true
          ? 'won'
          : coverage === false
            ? 'lost'
            : 'open'

      const updatedPayments: string[] = []

      for (const paymentId of paymentIds) {
        if (!/^[0-9]{1,30}$/.test(paymentId)) continue

        const payment = await mpGet(
          `/v1/payments/${encodeURIComponent(paymentId)}`,
          mpToken,
        )

        const refundedAmount = Number(
          payment.transaction_amount_refunded || 0,
        )

        const paymentStatus =
          payment.status === 'refunded'
            ? 'refunded'
            : payment.status === 'charged_back'
              ? 'charged_back'
              : payment.status === 'in_mediation'
                ? 'in_mediation'
                : 'approved'

        const result = await updatePaymentState(
          supabaseUrl,
          supabaseKey,
          paymentId,
          paymentStatus,
          refundedAmount,
          disputeStatus,
        )

        if (result) updatedPayments.push(paymentId)
      }

      eventDetails = {
        chargeback_id: dataId,
        coverage_applied: coverage ?? null,
        dispute_status: disputeStatus,
        updated_payments: updatedPayments,
      }
    }

    else {
      return json({ received: true, ignored: true })
    }

    await saveEvent(
      supabaseUrl,
      supabaseKey,
      eventId,
      topic,
      {
        event_id: eventId,
        topic,
        action,
        ...eventDetails,
      },
    )

    return json({ received: true })
  } catch (error) {
    console.error('Erro no webhook:', error)

    return json({ error: 'Erro interno no webhook.' }, 500)
  }
}
