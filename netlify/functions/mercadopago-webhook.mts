import { createHmac, timingSafeEqual } from 'node:crypto'

type MpObject = Record<string, any>

type PaymentStatus =
  | 'approved'
  | 'refunded'
  | 'charged_back'
  | 'in_mediation'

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

    if (parts[key] !== undefined) return false
    parts[key] = value
  }

  if (
    !/^[0-9]+$/.test(parts.ts || '') ||
    !/^[a-f0-9]{64}$/i.test(parts.v1 || '') ||
    !requestId ||
    requestId.length > 200 ||
    !dataId
  ) {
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
    console.error('Mercado Pago API:', response.status)
    throw new Error('Falha ao consultar o Mercado Pago.')
  }

  const result = await response.json()

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error('Resposta inválida do Mercado Pago.')
  }

  return result
}

function validUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  )
}

function getPlan(
  subscription: MpObject,
): 'monthly' | 'annual' | null {
  const recurring = subscription.auto_recurring
  const frequency = Number(recurring?.frequency)
  const frequencyType = recurring?.frequency_type
  const amount = Number(recurring?.transaction_amount)

  if (
    recurring?.currency_id !== 'BRL' ||
    !Number.isFinite(amount)
  ) {
    return null
  }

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
    console.error(
      `Supabase RPC ${functionName}:`,
      response.status,
      await response.text(),
    )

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
    console.error(
      'Erro ao registrar evento:',
      response.status,
      await response.text(),
    )

    throw new Error('Falha ao registrar evento.')
  }
}

async function updatePaymentState(
  supabaseUrl: string,
  supabaseKey: string,
  paymentId: string,
  paymentStatus: PaymentStatus,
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

function getChargebackPaymentIds(
  chargeback: MpObject,
): string[] {
  const values = Array.isArray(chargeback.payments)
    ? chargeback.payments
    : chargeback.payment_id !== undefined
      ? [chargeback.payment_id]
      : []

  const ids = values.map((item: any) => {
    if (
      typeof item === 'string' ||
      typeof item === 'number'
    ) {
      return String(item)
    }

    if (
      item &&
      typeof item === 'object' &&
      (typeof item.id === 'string' ||
        typeof item.id === 'number')
    ) {
      return String(item.id)
    }

    return ''
  })

  return [...new Set(ids)]
}

function isPaymentStatus(
  status: unknown,
): status is PaymentStatus {
  return (
    status === 'approved' ||
    status === 'refunded' ||
    status === 'charged_back' ||
    status === 'in_mediation'
  )
}

export default async (req: Request): Promise<Response> => {
  try {
    if (req.method !== 'POST') {
      return json({ error: 'Método não permitido.' }, 405)
    }

    // Aceita exclusivamente Deploy Preview.
    if (process.env.CONTEXT !== 'deploy-preview') {
      return json({
        error: 'Webhook disponível somente no ambiente de testes.',
      }, 403)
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

    if (
      !Number.isFinite(contentLength) ||
      contentLength > 10000
    ) {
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

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return json({ error: 'Corpo inválido.' }, 400)
    }

    // Não processa notificações reais neste ambiente de testes.
    if (body.live_mode === true) {
      return json({
        error: 'Notificação de produção bloqueada no ambiente de testes.',
      }, 403)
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

    if (
      body.data?.id !== undefined &&
      String(body.data.id) !== dataId
    ) {
      return json({ error: 'Identificadores divergentes.' }, 422)
    }

    const queryTopic = url.searchParams.get('type') || ''
    const bodyTopic = typeof body.type === 'string'
      ? body.type
      : ''

    if (
      queryTopic &&
      bodyTopic &&
      queryTopic !== bodyTopic
    ) {
      return json({ error: 'Tipos de evento divergentes.' }, 422)
    }

    const topic = bodyTopic || queryTopic
    const action = typeof body.action === 'string'
      ? body.action.slice(0, 100)
      : 'update'

    const notificationId = body.id === undefined
      ? ''
      : String(body.id)

    if (
      !topic ||
      topic.length > 100 ||
      (notificationId && !/^[0-9]{1,30}$/.test(notificationId))
    ) {
      return json({ error: 'Evento inválido.' }, 400)
    }

    const dbHeaders = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
    }

    const eventId = notificationId
      ? `mp-event:${topic}:${notificationId}`
      : `mp-event:${topic}:${dataId}:${action}`

    if (eventId.length > 200) {
      return json({ error: 'Evento inválido.' }, 400)
    }

    // Verifica se a notificação já foi processada.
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

    if (!Array.isArray(existing)) {
      throw new Error('Resposta inválida ao consultar eventos.')
    }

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
        return json({
          error: 'Referência de usuário inválida.',
        }, 422)
      }

      if (String(subscription.id) !== dataId) {
        return json({
          error: 'ID da assinatura divergente.',
        }, 422)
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
        `${supabaseUrl}/rest/v1/subscriptions?provider_preapproval_id=eq.${encodeURIComponent(dataId)}&select=id,user_id`,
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

      if (!Array.isArray(existingSubscription)) {
        throw new Error('Resposta inválida da assinatura.')
      }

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
        // Impede associar o ID a outro usuário.
        if (
          existingSubscription.length !== 1 ||
          existingSubscription[0].user_id !== userId
        ) {
          return json({
            error: 'Assinatura vinculada a usuário divergente.',
          }, 409)
        }

        saveResponse = await fetch(
          `${supabaseUrl}/rest/v1/subscriptions?provider_preapproval_id=eq.${encodeURIComponent(dataId)}&user_id=eq.${encodeURIComponent(userId)}`,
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
        // Uma reserva pendente ou assinatura anterior não pode
        // ser substituída pelo webhook.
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

        if (!Array.isArray(userSubscriptions)) {
          throw new Error('Resposta inválida da assinatura do usuário.')
        }

        if (userSubscriptions.length > 0) {
          return json({
            error: 'Assinatura ainda não confirmada ou já registrada. Nova tentativa necessária.',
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
          saveResponse.status,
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

    // 2. Cobrança recorrente.
    else if (topic === 'subscription_authorized_payment') {
      const charge = await mpGet(
        `/authorized_payments/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      if (String(charge.id) !== dataId) {
        return json({
          error: 'ID da cobrança divergente.',
        }, 422)
      }

      const paymentId = String(charge.payment?.id || '')

      if (!/^[0-9]{1,30}$/.test(paymentId)) {
        // Não salva o evento. Uma nova notificação poderá ser processada.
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

      if (!/^[0-9]{1,100}$/.test(preapprovalId)) {
        return json({
          error: 'Assinatura da cobrança não identificada.',
        }, 422)
      }

      const subscription = await mpGet(
        `/preapproval/${encodeURIComponent(preapprovalId)}`,
        mpToken,
      )

      const userId = subscription.external_reference
      const plan = getPlan(subscription)

      if (!validUuid(userId) || !plan) {
        return json({
          error: 'Usuário ou plano inválido.',
        }, 422)
      }

      const expectedAmount = plan === 'monthly'
        ? 14.90
        : 119.90

      if (
        charge.currency_id !== 'BRL' ||
        payment.currency_id !== 'BRL' ||
        !Number.isFinite(Number(charge.transaction_amount)) ||
        !Number.isFinite(Number(payment.transaction_amount)) ||
        Math.abs(Number(charge.transaction_amount) - expectedAmount) >= 0.001 ||
        Math.abs(Number(payment.transaction_amount) - expectedAmount) >= 0.001
      ) {
        return json({
          error: 'Valor ou moeda da cobrança inválidos.',
        }, 422)
      }

      if (
        String(subscription.id) !== preapprovalId ||
        String(payment.id) !== paymentId
      ) {
        return json({
          error: 'Vínculo da cobrança inválido.',
        }, 422)
      }

      // Somente pagamento aprovado cria direito Premium.
      if (payment.status === 'approved') {
        const paidAt = payment.date_approved || payment.date_created

        if (
          typeof paidAt !== 'string' ||
          !Number.isFinite(new Date(paidAt).getTime())
        ) {
          return json({
            error: 'Data de aprovação inválida.',
          }, 422)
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

    // 3. Atualizações de pagamento.
    else if (topic === 'payment') {
      const payment = await mpGet(
        `/v1/payments/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      const paymentId = String(payment.id)

      if (paymentId !== dataId) {
        return json({
          error: 'ID do pagamento divergente.',
        }, 422)
      }

      const refundedAmount = Number(
        payment.transaction_amount_refunded ?? 0,
      )

      if (
        !Number.isFinite(refundedAmount) ||
        refundedAmount < 0
      ) {
        return json({
          error: 'Valor reembolsado inválido.',
        }, 422)
      }

      if (!isPaymentStatus(payment.status)) {
        eventDetails = {
          payment_id: paymentId,
          payment_status: payment.status || null,
          ignored: true,
        }
      } else {
        const result = await updatePaymentState(
          supabaseUrl,
          supabaseKey,
          paymentId,
          payment.status,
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

    // 4. Contestações.
    else if (topic === 'topic_chargebacks_wh') {
      if (!callerId || !/^[0-9]{1,30}$/.test(callerId)) {
        throw new Error(
          'MERCADOPAGO_USER_ID não configurado corretamente.',
        )
      }

      const chargeback = await mpGet(
        `/v1/chargebacks/${encodeURIComponent(dataId)}`,
        mpToken,
        callerId,
      )

      if (String(chargeback.id) !== dataId) {
        return json({
          error: 'ID da contestação divergente.',
        }, 422)
      }

      const paymentIds = getChargebackPaymentIds(chargeback)

      if (
        paymentIds.length === 0 ||
        paymentIds.some(id => !/^[0-9]{1,30}$/.test(id))
      ) {
        return json({
          error: 'Pagamento da contestação inválido ou não identificado.',
        }, 422)
      }

      const coverage = chargeback.coverage_applied

      if (
        coverage !== true &&
        coverage !== false &&
        coverage !== null
      ) {
        return json({
          error: 'Resultado da contestação inválido.',
        }, 422)
      }

      const disputeStatus =
        coverage === true
          ? 'won'
          : coverage === false
            ? 'lost'
            : 'open'

      const updatedPayments: string[] = []

      for (const paymentId of paymentIds) {
        const payment = await mpGet(
          `/v1/payments/${encodeURIComponent(paymentId)}`,
          mpToken,
        )

        if (String(payment.id) !== paymentId) {
          throw new Error('ID do pagamento da contestação divergente.')
        }

        const refundedAmount = Number(
          payment.transaction_amount_refunded ?? 0,
        )

        if (
          !Number.isFinite(refundedAmount) ||
          refundedAmount < 0
        ) {
          throw new Error('Valor reembolsado inválido na contestação.')
        }

        // Nunca transforma status desconhecido em approved.
        if (!isPaymentStatus(payment.status)) {
          throw new Error(
            'Status de pagamento desconhecido na contestação.',
          )
        }

        const result = await updatePaymentState(
          supabaseUrl,
          supabaseKey,
          paymentId,
          payment.status,
          refundedAmount,
          disputeStatus,
        )

        if (result) {
          updatedPayments.push(paymentId)
        }
      }

      eventDetails = {
        chargeback_id: dataId,
        coverage_applied: coverage,
        dispute_status: disputeStatus,
        updated_payments: updatedPayments,
      }
    }

    // 5. Reclamações: consulta e registra, sem alterar direitos Premium.
    else if (topic === 'topic_claims_integration_wh') {
      const claim = await mpGet(
        `/post-purchase/v1/claims/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      if (String(claim.id) !== dataId) {
        return json({
          error: 'ID da reclamação divergente.',
        }, 422)
      }

      const resourceId = String(claim.resource_id ?? '')
      const claimStatus = claim.status
      const claimType = claim.type

      if (
        !/^[0-9]{1,30}$/.test(resourceId) ||
        !['opened', 'closed', 'cancelled'].includes(String(claimStatus)) ||
        typeof claimType !== 'string' ||
        claimType.length === 0 ||
        claimType.length > 100
      ) {
        return json({
          error: 'Dados da reclamação inválidos.',
        }, 422)
      }

      const claimDateCreated =
        typeof claim.date_created === 'string' &&
        Number.isFinite(new Date(claim.date_created).getTime())
          ? new Date(claim.date_created).toISOString()
          : null

      const claimLastUpdated =
        typeof claim.last_updated === 'string' &&
        Number.isFinite(new Date(claim.last_updated).getTime())
          ? new Date(claim.last_updated).toISOString()
          : null

      eventDetails = {
        claim_id: dataId,
        resource_id: resourceId,
        resource: typeof claim.resource === 'string'
          ? claim.resource
          : null,
        claim_status: claimStatus,
        claim_type: claimType,
        stage: typeof claim.stage === 'string'
          ? claim.stage
          : null,
        reason_id: claim.reason_id == null
          ? null
          : String(claim.reason_id),
        date_created: claimDateCreated,
        last_updated: claimLastUpdated,
        premium_access_changed: false,
      }
    }

    else {
      return json({
        received: true,
        ignored: true,
      })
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

    return json({
      error: 'Erro interno no webhook.',
    }, 500)
  }
}