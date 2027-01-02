
import { createHmac, timingSafeEqual } from 'node:crypto'

type JsonObject = Record<string, any>

const MONTHLY_AMOUNT = 14.90
const ANNUAL_AMOUNT = 119.90

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  )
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

  const timestamp = Number(parts.ts)

  if (
    !Number.isSafeInteger(timestamp) ||
    timestamp <= 0 ||
    Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300
  ) {
    return false
  }

  const manifest = `id:${dataId};request-id:${requestId};ts:${parts.ts};`

  const expected = createHmac('sha256', secret)
    .update(manifest)
    .digest()

  try {
    if (!/^[a-f0-9]{64}$/i.test(parts.v1)) return false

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
  extraHeaders: Record<string, string> = {},
): Promise<JsonObject> {
  const response = await fetch(`https://api.mercadopago.com${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      ...extraHeaders,
    },
    signal: AbortSignal.timeout(15000),
  })

  if (!response.ok) {
    throw new Error(`Mercado Pago API retornou HTTP ${response.status}.`)
  }

  return response.json()
}

function getPlan(subscription: JsonObject): 'monthly' | 'annual' | null {
  const recurring = subscription.auto_recurring
  const frequency = Number(recurring?.frequency)
  const frequencyType = recurring?.frequency_type
  const amount = Number(recurring?.transaction_amount)

  if (recurring?.currency_id !== 'BRL') return null
  if (frequencyType !== 'months') return null

  if (frequency === 1 && amount === MONTHLY_AMOUNT) {
    return 'monthly'
  }

  if (frequency === 12 && amount === ANNUAL_AMOUNT) {
    return 'annual'
  }

  return null
}

function getSubscriptionStatus(value: unknown): string | null {
  const statuses: Record<string, string> = {
    pending: 'pending',
    authorized: 'authorized',
    paused: 'paused',
    cancelled: 'cancelled',
  }

  if (typeof value !== 'string') return null
  return statuses[value] || null
}

function getPaymentStatus(value: unknown): string | null {
  if (typeof value !== 'string') return null

  const allowed = [
    'approved',
    'refunded',
    'charged_back',
    'in_mediation',
  ]

  return allowed.includes(value) ? value : null
}

async function saveEvent(
  supabaseUrl: string,
  headers: Record<string, string>,
  eventId: string,
  topic: string,
  payload: JsonObject,
): Promise<void> {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/payment_events?on_conflict=provider_event_id`,
    {
      method: 'POST',
      headers: {
        ...headers,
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
    throw new Error(
      `Falha ao registrar evento no Supabase: ${await response.text()}`,
    )
  }
}

async function updatePaymentState(
  supabaseUrl: string,
  headers: Record<string, string>,
  paymentId: string,
  paymentStatus: string,
  refundedAmount: number,
  disputeStatus: string | null,
): Promise<boolean> {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/update_mp_payment_state`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        p_payment_id: paymentId,
        p_payment_status: paymentStatus,
        p_refunded_amount: refundedAmount,
        p_dispute_status: disputeStatus,
      }),
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!response.ok) {
    throw new Error(
      `Falha ao atualizar pagamento: ${await response.text()}`,
    )
  }

  return response.json()
}

async function processApprovedSubscriptionPayment(
  supabaseUrl: string,
  headers: Record<string, string>,
  chargeId: string,
  token: string,
): Promise<JsonObject> {
  const charge = await mpGet(
    `/authorized_payments/${encodeURIComponent(chargeId)}`,
    token,
  )

  if (String(charge.id) !== chargeId) {
    throw new Error('ID da cobrança recorrente divergente.')
  }

  const paymentId = String(charge.payment?.id || '')

  if (!/^[0-9]{1,30}$/.test(paymentId)) {
    return {
      charge_id: chargeId,
      ignored: true,
      reason: 'Cobrança ainda sem pagamento associado.',
    }
  }

  const payment = await mpGet(
    `/v1/payments/${encodeURIComponent(paymentId)}`,
    token,
  )

  if (String(payment.id) !== paymentId) {
    throw new Error('ID do pagamento divergente.')
  }

  if (payment.status !== 'approved') {
    return {
      charge_id: chargeId,
      payment_id: paymentId,
      payment_status: payment.status || null,
      ignored: true,
      reason: 'Pagamento ainda não aprovado.',
    }
  }

  const preapprovalId = String(charge.preapproval_id || '')

  if (!preapprovalId || preapprovalId.length > 100) {
    throw new Error('Identificador da assinatura inválido.')
  }

  const subscription = await mpGet(
    `/preapproval/${encodeURIComponent(preapprovalId)}`,
    token,
  )

  if (String(subscription.id) !== preapprovalId) {
    throw new Error('ID da assinatura divergente.')
  }

  const userId = subscription.external_reference

  if (!isUuid(userId)) {
    throw new Error('Referência de usuário inválida.')
  }

  const plan = getPlan(subscription)

  if (!plan) {
    throw new Error('Plano, frequência, valor ou moeda inválidos.')
  }

  const expectedAmount =
    plan === 'monthly' ? MONTHLY_AMOUNT : ANNUAL_AMOUNT

  const chargeAmount = Number(charge.transaction_amount)
  const paymentAmount = Number(payment.transaction_amount)

  if (
    charge.currency_id !== 'BRL' ||
    payment.currency_id !== 'BRL' ||
    chargeAmount !== expectedAmount ||
    paymentAmount !== expectedAmount
  ) {
    throw new Error('Valor ou moeda do pagamento não correspondem ao plano.')
  }

  if (
    payment.external_reference &&
    payment.external_reference !== userId
  ) {
    throw new Error('Usuário do pagamento não corresponde à assinatura.')
  }

  const paidAt = new Date(payment.date_approved || '')

  if (
    !Number.isFinite(paidAt.getTime()) ||
    paidAt.getTime() > Date.now() + 5 * 60 * 1000
  ) {
    throw new Error('Data de aprovação do pagamento inválida.')
  }

  const subscriptionStatus = getSubscriptionStatus(subscription.status)

  if (!subscriptionStatus || subscriptionStatus === 'pending') {
    throw new Error('Estado da assinatura não permite processar a cobrança.')
  }

  const rpcResponse = await fetch(
    `${supabaseUrl}/rest/v1/rpc/process_mp_approved_payment`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        p_event_id: `mp-payment:${paymentId}`,
        p_event_type: 'subscription_authorized_payment',
        p_payload: {
          charge_id: chargeId,
          payment_id: paymentId,
          preapproval_id: preapprovalId,
          payment_status: payment.status,
          amount: paymentAmount,
          currency: payment.currency_id,
        },
        p_user_id: userId,
        p_plan: plan,
        p_status: subscriptionStatus,
        p_preapproval_id: preapprovalId,
        p_payment_id: paymentId,
        p_amount: paymentAmount,
        p_paid_at: paidAt.toISOString(),
      }),
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!rpcResponse.ok) {
    throw new Error(
      `Falha ao registrar pagamento aprovado: ${await rpcResponse.text()}`,
    )
  }

  const processed = await rpcResponse.json()

  return {
    charge_id: chargeId,
    payment_id: paymentId,
    preapproval_id: preapprovalId,
    user_id: userId,
    plan,
    payment_status: payment.status,
    processed,
  }
}

async function processPaymentUpdate(
  supabaseUrl: string,
  headers: Record<string, string>,
  paymentId: string,
  token: string,
): Promise<JsonObject> {
  const payment = await mpGet(
    `/v1/payments/${encodeURIComponent(paymentId)}`,
    token,
  )

  if (String(payment.id) !== paymentId) {
    throw new Error('ID do pagamento divergente.')
  }

  const status = getPaymentStatus(payment.status)

  if (!status) {
    return {
      payment_id: paymentId,
      ignored: true,
      reason: 'Estado do pagamento não exige atualização de acesso.',
    }
  }

  let refundedAmount = Number(payment.transaction_amount_refunded || 0)

  if (status === 'refunded' && refundedAmount === 0) {
    refundedAmount = Number(payment.transaction_amount)
  }

  if (
    !Number.isFinite(refundedAmount) ||
    refundedAmount < 0
  ) {
    throw new Error('Valor reembolsado inválido.')
  }

  const disputeStatus =
    status === 'in_mediation' ? 'open' : null

  const updated = await updatePaymentState(
    supabaseUrl,
    headers,
    paymentId,
    status,
    refundedAmount,
    disputeStatus,
  )

  return {
    payment_id: paymentId,
    payment_status: status,
    refunded_amount: refundedAmount,
    dispute_status: disputeStatus,
    entitlement_updated: updated,
  }
}

async function processClaim(
  claimId: string,
  token: string,
): Promise<JsonObject> {
  if (!/^[0-9]{1,30}$/.test(claimId)) {
    throw new Error('Identificador da reclamação inválido.')
  }

  const claim = await mpGet(
    `/post-purchase/v1/claims/${encodeURIComponent(claimId)}`,
    token,
  )

  if (String(claim.id) !== claimId) {
    throw new Error('ID da reclamação divergente.')
  }

  if (typeof claim.status !== 'string' || !claim.status) {
    throw new Error('Estado da reclamação inválido.')
  }

  return {
    claim_id: claimId,
    claim_status: claim.status,
    claim_type: claim.type || null,
    claim_stage: claim.stage || null,
    resource: claim.resource || null,
    resource_id: claim.resource_id
      ? String(claim.resource_id)
      : null,
    entitlement_changed: false,
  }
}

async function processChargeback(
  supabaseUrl: string,
  headers: Record<string, string>,
  chargebackId: string,
  token: string,
  sellerId: string,
): Promise<JsonObject> {
  const chargeback = await mpGet(
    `/v1/chargebacks/${encodeURIComponent(chargebackId)}`,
    token,
    { 'X-Caller-Id': sellerId },
  )

  if (String(chargeback.id) !== chargebackId) {
    throw new Error('ID da contestação divergente.')
  }

  if (!Array.isArray(chargeback.payments)) {
    throw new Error('A contestação não retornou os pagamentos associados.')
  }

  const results: JsonObject[] = []

  for (const item of chargeback.payments) {
    const paymentId = String(item || '')

    if (!/^[0-9]{1,30}$/.test(paymentId)) {
      continue
    }

    const payment = await mpGet(
      `/v1/payments/${encodeURIComponent(paymentId)}`,
      token,
    )

    const paymentStatus = getPaymentStatus(payment.status)

    if (!paymentStatus) continue

    const refundedAmount = Number(
      payment.transaction_amount_refunded || 0,
    )

    if (!Number.isFinite(refundedAmount) || refundedAmount < 0) {
      throw new Error('Valor reembolsado inválido na contestação.')
    }

    let disputeStatus: string | null = null

    if (chargeback.coverage_applied === true) {
      disputeStatus = 'won'
    } else if (
      chargeback.coverage_applied === false &&
      paymentStatus === 'charged_back'
    ) {
      disputeStatus = 'lost'
    } else if (paymentStatus === 'in_mediation') {
      disputeStatus = 'open'
    }

    const updated = await updatePaymentState(
      supabaseUrl,
      headers,
      paymentId,
      paymentStatus,
      refundedAmount,
      disputeStatus,
    )

    results.push({
      payment_id: paymentId,
      payment_status: paymentStatus,
      dispute_status: disputeStatus,
      entitlement_updated: updated,
    })
  }

  return {
    chargeback_id: chargebackId,
    payments: results,
  }
}

export default async (req: Request): Promise<Response> => {
  try {
    if (req.method !== 'POST') {
      return json({ error: 'Método não permitido.' }, 405)
    }

    // Não habilitar cobranças reais nesta fase.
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

    let body: JsonObject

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
      !/^[a-zA-Z0-9_-]{1,100}$/.test(dataId)
    ) {
      return json({ error: 'Identificador inválido.' }, 400)
    }

    if (!validSignature(signature, requestId, dataId, secret)) {
      return json({ error: 'Assinatura inválida.' }, 401)
    }

    const topic = String(
      body.type || url.searchParams.get('type') || '',
    )

    const notificationId = String(body.id || '')

    if (
      notificationId.length > 200 ||
      !notificationId
    ) {
      return json({ error: 'ID de notificação inválido.' }, 400)
    }

    const dbHeaders = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
    }

    let eventDetails: JsonObject = {}

    if (topic === 'subscription_preapproval') {
      const subscription = await mpGet(
        `/preapproval/${encodeURIComponent(dataId)}`,
        mpToken,
      )

      if (String(subscription.id) !== dataId) {
        throw new Error('ID da assinatura divergente.')
      }

      const userId = subscription.external_reference

      if (!isUuid(userId)) {
        throw new Error('Referência de usuário inválida.')
      }

      const status = getSubscriptionStatus(subscription.status)
      const plan = getPlan(subscription)

      if (!status || !plan) {
        throw new Error('Dados da assinatura inválidos.')
      }

      const recurring = subscription.auto_recurring

      if (recurring?.currency_id !== 'BRL') {
        throw new Error('Moeda da assinatura inválida.')
      }

      const providerId = String(subscription.id)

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
          throw new Error('Próxima cobrança ainda não confirmada.')
        }

        periodEnd = parsedDate.toISOString()
      }

      const response = await fetch(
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

      if (!response.ok) {
        throw new Error(
          `Falha ao atualizar assinatura: ${await response.text()}`,
        )
      }

      eventDetails = {
        subscription_id: providerId,
        user_id: userId,
        plan,
        subscription_status: status,
      }
    } else if (topic === 'subscription_authorized_payment') {
      eventDetails = await processApprovedSubscriptionPayment(
        supabaseUrl,
        dbHeaders,
        dataId,
        mpToken,
      )
    } else if (topic === 'payment') {
      eventDetails = await processPaymentUpdate(
        supabaseUrl,
        dbHeaders,
        dataId,
        mpToken,
      )
    } else if (topic === 'topic_claims_integration_wh') {
      eventDetails = await processClaim(dataId, mpToken)
    } else if (
      topic === 'topic_chargebacks_wh' ||
      topic === 'chargebacks'
    ) {
      const sellerId = String(body.user_id || '')

      if (!/^[0-9]{1,30}$/.test(sellerId)) {
        throw new Error('Identificador da conta vendedora inválido.')
      }

      eventDetails = await processChargeback(
        supabaseUrl,
        dbHeaders,
        dataId,
        mpToken,
        sellerId,
      )
    } else {
      return json({ received: true, ignored: true })
    }

    await saveEvent(
      supabaseUrl,
      dbHeaders,
      `mp-notification:${notificationId}`,
      topic,
      {
        notification_id: notificationId,
        topic,
        action: body.action || null,
        resource_id: dataId,
        ...eventDetails,
      },
    )

    return json({
      received: true,
      processed: true,
      topic,
    })
  } catch (error) {
    console.error('Erro no webhook do Mercado Pago:', error)

    return json({
      error: 'Falha ao processar notificação.',
    }, 500)
  }
}
