
import { createHmac, timingSafeEqual } from 'node:crypto'

type JsonObject = Record&lt;string, any&gt;

const MONTHLY_AMOUNT = 14.90
const ANNUAL_AMOUNT = 119.90

const WEBHOOK_LEASE_SECONDS = 900
const HEARTBEAT_INTERVAL_MS = 60_000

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
  const parts: Record&lt;string, string&gt; = {}

  for (const item of signature.split(',')) {
    const separator = item.indexOf('=')
    if (separator &lt; 0) continue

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
    timestamp &lt;= 0 ||
    Math.abs(Math.floor(Date.now() / 1000) - timestamp) &gt; 300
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
  extraHeaders: Record&lt;string, string&gt; = {},
): Promise&lt;JsonObject&gt; {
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

async function supabaseRpc(
  supabaseUrl: string,
  headers: Record&lt;string, string&gt;,
  functionName: string,
  payload: JsonObject,
): Promise&lt;any&gt; {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/${functionName}`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    },
  )

  if (!response.ok) {
    throw new Error(
      `Falha na operação Supabase ${functionName}: HTTP ${response.status}.`,
    )
  }

  return response.json()
}

async function claimEvent(
  supabaseUrl: string,
  headers: Record&lt;string, string&gt;,
  eventId: string,
  topic: string,
  payload: JsonObject,
): Promise&lt;{
  claimed: boolean
  lease_token: string | null
  event_status: string
  attempt_count: number
}&gt; {
  const result = await supabaseRpc(
    supabaseUrl,
    headers,
    'claim_mp_webhook_event',
    {
      p_event_id: eventId,
      p_event_type: topic,
      p_payload: payload,
      p_lease_seconds: WEBHOOK_LEASE_SECONDS,
    },
  )

  const row = Array.isArray(result) ? result[0] : result

  if (
    !row ||
    typeof row.claimed !== 'boolean' ||
    typeof row.event_status !== 'string'
  ) {
    throw new Error('Resposta inválida ao reservar evento.')
  }

  if (
    row.claimed &&
    (typeof row.lease_token !== 'string' || !row.lease_token)
  ) {
    throw new Error('Reserva retornou token inválido.')
  }

  return {
    claimed: row.claimed,
    lease_token: row.lease_token || null,
    event_status: row.event_status,
    attempt_count: Number(row.attempt_count || 0),
  }
}

async function renewEvent(
  supabaseUrl: string,
  headers: Record&lt;string, string&gt;,
  eventId: string,
  leaseToken: string,
): Promise&lt;boolean&gt; {
  const result = await supabaseRpc(
    supabaseUrl,
    headers,
    'renew_mp_webhook_event',
    {
      p_event_id: eventId,
      p_lease_token: leaseToken,
      p_lease_seconds: WEBHOOK_LEASE_SECONDS,
    },
  )

  return result === true
}

async function finishEvent(
  supabaseUrl: string,
  headers: Record&lt;string, string&gt;,
  eventId: string,
  leaseToken: string,
  success: boolean,
  error?: string,
): Promise&lt;boolean&gt; {
  const result = await supabaseRpc(
    supabaseUrl,
    headers,
    'finish_mp_webhook_event',
    {
      p_event_id: eventId,
      p_lease_token: leaseToken,
      p_success: success,
      p_error: error || null,
    },
  )

  return result === true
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
  const statuses: Record&lt;string, string&gt; = {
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

async function updatePaymentState(
  supabaseUrl: string,
  headers: Record&lt;string, string&gt;,
  paymentId: string,
  paymentStatus: string,
  refundedAmount: number,
  disputeStatus: string | null,
): Promise&lt;boolean&gt; {
  const result = await supabaseRpc(
    supabaseUrl,
    headers,
    'update_mp_payment_state',
    {
      p_payment_id: paymentId,
      p_payment_status: paymentStatus,
      p_refunded_amount: refundedAmount,
      p_dispute_status: disputeStatus,
    },
  )

  return result === true
}

async function processApprovedSubscriptionPayment(
  supabaseUrl: string,
  headers: Record&lt;string, string&gt;,
  chargeId: string,
  token: string,
): Promise&lt;JsonObject&gt; {
  const charge = await mpGet(
    `/authorized_payments/${encodeURIComponent(chargeId)}`,
    token,
  )

  if (String(charge.id) !== chargeId) {
    throw new Error('ID da cobrança recorrente divergente.')
  }

  const paymentId = String(charge.payment?.id || '')

  if (!/^[0-9]{1,30}$/.test(paymentId)) {
    throw new Error(
      'Cobrança ainda sem pagamento associado. Nova tentativa necessária.',
    )
  }

  const payment = await mpGet(
    `/v1/payments/${encodeURIComponent(paymentId)}`,
    token,
  )

  if (String(payment.id) !== paymentId) {
    throw new Error('ID do pagamento divergente.')
  }

  if (payment.status !== 'approved') {
    throw new Error(
      'Pagamento ainda não aprovado. Nova tentativa necessária.',
    )
  }

  const preapprovalId = String(charge.preapproval_id || '')

  if (!preapprovalId || preapprovalId.length &gt; 100) {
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
    paidAt.getTime() &gt; Date.now() + 5 * 60 * 1000
  ) {
    throw new Error('Data de aprovação do pagamento inválida.')
  }

  const subscriptionStatus = getSubscriptionStatus(subscription.status)

  if (!subscriptionStatus || subscriptionStatus === 'pending') {
    throw new Error('Estado da assinatura não permite processar a cobrança.')
  }

  const processed = await supabaseRpc(
    supabaseUrl,
    headers,
    'process_mp_approved_payment',
    {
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
    },
  )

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
  headers: Record&lt;string, string&gt;,
  paymentId: string,
  token: string,
): Promise&lt;JsonObject&gt; {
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

  if (!Number.isFinite(refundedAmount) || refundedAmount &lt; 0) {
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

  if (!updated) {
    throw new Error(
      'Pagamento ainda não localizado no controle de acesso. Nova tentativa necessária.',
    )
  }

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
): Promise&lt;JsonObject&gt; {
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
  headers: Record&lt;string, string&gt;,
  chargebackId: string,
  token: string,
  sellerId: string,
): Promise&lt;JsonObject&gt; {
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
      throw new Error('ID de pagamento inválido na contestação.')
    }

    const payment = await mpGet(
      `/v1/payments/${encodeURIComponent(paymentId)}`,
      token,
    )

    if (String(payment.id) !== paymentId) {
      throw new Error('ID do pagamento da contestação divergente.')
    }

    const paymentStatus = getPaymentStatus(payment.status)

    if (!paymentStatus) continue

    const refundedAmount = Number(
      payment.transaction_amount_refunded || 0,
    )

    if (!Number.isFinite(refundedAmount) || refundedAmount &lt; 0) {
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

    if (!updated) {
      throw new Error(
        'Pagamento da contestação ainda não localizado no controle de acesso.',
      )
    }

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

export default async (req: Request): Promise&lt;Response&gt; =&gt; {
  let supabaseUrl = ''
  let dbHeaders: Record&lt;string, string&gt; = {}
  let eventId = ''
  let leaseToken = ''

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
    supabaseUrl = process.env.VITE_SUPABASE_URL || ''
    const supabaseKey = process.env.SUPABASE_SECRET_KEY

    if (!secret || !mpToken || !supabaseUrl || !supabaseKey) {
      return json({ error: 'Configuração incompleta.' }, 500)
    }

    const contentLength = Number(
      req.headers.get('content-length') || 0,
    )

    if (contentLength &gt; 10000) {
      return json({ error: 'Requisição muito grande.' }, 413)
    }

    const rawBody = await req.text()

    if (rawBody.length &gt; 10000) {
      return json({ error: 'Requisição muito grande.' }, 413)
    }

    let body: JsonObject

    try {
      body = JSON.parse(rawBody)
    } catch {
      return json({ error: 'JSON inválido.' }, 400)
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ error: 'Corpo da requisição inválido.' }, 400)
    }

    const url = new URL(req.url)
    const dataId = url.searchParams.get('data.id')

    const signature = req.headers.get('x-signature') || ''
    const requestId = req.headers.get('x-request-id') || ''

    if (!dataId || !/^[a-zA-Z0-9_-]{1,100}$/.test(dataId)) {
      return json({ error: 'Identificador inválido.' }, 400)
    }

    if (!validSignature(signature, requestId, dataId, secret)) {
      return json({ error: 'Assinatura inválida.' }, 401)
    }

    const topic = String(
      url.searchParams.get('type') || body.type || '',
    )

    const notificationId = String(body.id ?? '')

    if (
      !notificationId ||
      notificationId.length &gt; 200 ||
      !/^[a-zA-Z0-9_-]+$/.test(notificationId)
    ) {
      return json({ error: 'ID de notificação inválido.' }, 400)
    }

    const supportedTopics = [
      'subscription_preapproval',
      'subscription_authorized_payment',
      'payment',
      'topic_claims_integration_wh',
      'topic_chargebacks_wh',
      'chargebacks',
    ]

    if (!supportedTopics.includes(topic)) {
      return json({ received: true, ignored: true })
    }

    dbHeaders = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
    }

    eventId = `mp-notification:${notificationId}`

    const claim = await claimEvent(
      supabaseUrl,
      dbHeaders,
      eventId,
      topic,
      {
        notification_id: notificationId,
        topic,
        action: body.action || null,
        resource_id: dataId,
      },
    )

    if (!claim.claimed || !claim.lease_token) {
      if (claim.event_status === 'processed') {
        return json({
          received: true,
          duplicate: true,
          processed: true,
        })
      }

      return json({
        received: true,
        processing: true,
        retry: true,
      }, 503)
    }

    leaseToken = claim.lease_token

    let leaseLost = false
    let heartbeatRunning: Promise&lt;void&gt; | null = null

    const heartbeat = setInterval(() =&gt; {
      if (heartbeatRunning || leaseLost) return

      heartbeatRunning = (async () =&gt; {
        try {
          const renewed = await renewEvent(
            supabaseUrl,
            dbHeaders,
            eventId,
            leaseToken,
          )

          if (!renewed) {
            leaseLost = true
          }
        } catch {
          console.error('Falha ao renovar reserva do webhook.')
          leaseLost = true
        }
      })().finally(() =&gt; {
        heartbeatRunning = null
      })
    }, HEARTBEAT_INTERVAL_MS)

    try {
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
            parsedDate.getTime() &lt;= Date.now()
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
            `Falha ao atualizar assinatura: HTTP ${response.status}.`,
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
        const configuredSellerId =
          process.env.MERCADOPAGO_USER_ID || ''

        const notificationSellerId = String(body.user_id || '')

        if (!/^[0-9]{1,30}$/.test(configuredSellerId)) {
          throw new Error('ID da conta vendedora não configurado.')
        }

        if (
          !/^[0-9]{1,30}$/.test(notificationSellerId) ||
          notificationSellerId !== configuredSellerId
        ) {
          throw new Error(
            'Conta vendedora da notificação não corresponde.',
          )
        }

        eventDetails = await processChargeback(
          supabaseUrl,
          dbHeaders,
          dataId,
          mpToken,
          configuredSellerId,
        )
      }

      clearInterval(heartbeat)

      if (heartbeatRunning) {
        await heartbeatRunning
      }

      if (leaseLost) {
        return json({
          received: true,
          retry: true,
          error: 'Reserva do evento perdida durante o processamento.',
        }, 503)
      }

      const finished = await finishEvent(
        supabaseUrl,
        dbHeaders,
        eventId,
        leaseToken,
        true,
      )

      if (!finished) {
        throw new Error('Não foi possível confirmar a finalização do evento.')
      }

      return json({
        received: true,
        processed: true,
        topic,
        attempt: claim.attempt_count,
        details: eventDetails,
      })
    } catch (error) {
      clearInterval(heartbeat)

      if (heartbeatRunning) {
        await heartbeatRunning
      }

      if (!leaseLost) {
        try {
          await finishEvent(
            supabaseUrl,
            dbHeaders,
            eventId,
            leaseToken,
            false,
            'Falha durante o processamento. Nova tentativa permitida.',
          )
        } catch {
          console.error('Não foi possível registrar a falha do evento.')
        }
      }

      throw error
    }
  } catch (error) {
    console.error('Erro no webhook do Mercado Pago:', error)

    return json({
      error: 'Falha ao processar notificação.',
    }, 500)
  }
}

