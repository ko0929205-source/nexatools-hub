
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function callSupabaseRpc(
  url: string,
  secretKey: string,
  functionName: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  const response = await fetch(
    `${url}/rest/v1/rpc/${functionName}`,
    {
      method: 'POST',
      headers: {
        apikey: secretKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    },
  )

  const responseText = await response.text()

  if (!response.ok) {
    console.error(
      `Supabase RPC ${functionName} falhou:`,
      response.status,
    )
    throw new Error('Falha na operação de assinatura.')
  }

  let result: unknown

  try {
    result = JSON.parse(responseText)
  } catch {
    throw new Error('Resposta inválida do Supabase.')
  }

  return result === true
}

export default async (req: Request): Promise<Response> => {
  let supabaseUrl = ''
  let secretKey = ''
  let userId = ''
  let creationStarted = false

  try {
    if (req.method !== 'POST') {
      return json({ error: 'Método não permitido.' }, 405)
    }

    // Somente Deploy Preview durante os testes.
    if (process.env.CONTEXT !== 'deploy-preview') {
      return json({ error: 'Integração disponível somente em testes.' }, 403)
    }

    supabaseUrl = process.env.VITE_SUPABASE_URL || ''
    const supabaseAnonKey =
      process.env.VITE_SUPABASE_ANON_KEY || ''
    secretKey = process.env.SUPABASE_SECRET_KEY || ''
    const accessToken =
      process.env.MERCADOPAGO_ACCESS_TOKEN || ''

    if (
      !supabaseUrl ||
      !supabaseAnonKey ||
      !secretKey ||
      !accessToken
    ) {
      return json({ error: 'Configuração do servidor incompleta.' }, 500)
    }

    const authorization = req.headers.get('authorization')

    if (!authorization?.startsWith('Bearer ')) {
      return json({ error: 'Faça login para continuar.' }, 401)
    }

    const userToken = authorization.slice(7)

    if (!userToken || userToken.length > 5000) {
      return json({ error: 'Sessão inválida.' }, 401)
    }

    const userResponse = await fetch(
      `${supabaseUrl}/auth/v1/user`,
      {
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${userToken}`,
        },
        signal: AbortSignal.timeout(15000),
      },
    )

    if (!userResponse.ok) {
      return json({ error: 'Sessão inválida ou expirada.' }, 401)
    }

    const user = await userResponse.json()

    if (
      typeof user.id !== 'string' ||
      typeof user.email !== 'string' ||
      !user.email_confirmed_at
    ) {
      return json({ error: 'Confirme seu e-mail antes de assinar.' }, 403)
    }

    userId = user.id

    const contentLength = Number(
      req.headers.get('content-length') || 0,
    )

    if (contentLength > 2000) {
      return json({ error: 'Requisição muito grande.' }, 413)
    }

    let body: any

    try {
      body = await req.json()
    } catch {
      return json({ error: 'JSON inválido.' }, 400)
    }

    const plan = body?.plan

    if (plan !== 'monthly' && plan !== 'annual') {
      return json({ error: 'Plano inválido.' }, 400)
    }

    let payerEmail = user.email

    if (body?.payer_email !== undefined) {
      if (
        typeof body.payer_email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.payer_email)
      ) {
        return json({ error: 'E-mail de teste inválido.' }, 400)
      }

      payerEmail = body.payer_email
    }

    const amount = plan === 'annual' ? 119.90 : 14.90

    // 1. Reserva a assinatura no banco.
    const reserved = await callSupabaseRpc(
      supabaseUrl,
      secretKey,
      'reserve_mp_subscription',
      {
        p_user_id: userId,
        p_plan: plan,
      },
    )

    if (!reserved) {
      return json({
        error: 'Já existe uma assinatura pendente ou ativa. Verifique sua conta antes de tentar novamente.',
      }, 409)
    }

    // 2. Marca que a criação será iniciada.
    const started = await callSupabaseRpc(
      supabaseUrl,
      secretKey,
      'start_mp_subscription_creation',
      {
        p_user_id: userId,
      },
    )

    if (!started) {
      return json({
        error: 'Não foi possível iniciar a reserva. Tente novamente mais tarde.',
      }, 409)
    }

    creationStarted = true

    // 3. Solicita a assinatura ao Mercado Pago.
    const payload = {
      reason: plan === 'annual'
        ? 'NexaTools Hub Premium Anual'
        : 'NexaTools Hub Premium Mensal',
      external_reference: userId,
      payer_email: payerEmail,
      auto_recurring: {
        frequency: plan === 'annual' ? 12 : 1,
        frequency_type: 'months',
        transaction_amount: amount,
        currency_id: 'BRL',
      },
      back_url:
        'https://nexatoolshub.com.br/minha-conta?assinatura=retorno',
      status: 'pending',
    }

    const mpResponse = await fetch(
      'https://api.mercadopago.com/preapproval',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20000),
      },
    )

    const responseText = await mpResponse.text()
    let result: any = null

    try {
      result = JSON.parse(responseText)
    } catch {
      // Resposta ilegível: não liberar a reserva.
    }

    if (!mpResponse.ok) {
      console.error(
        'Mercado Pago recusou a criação:',
        mpResponse.status,
      )

      // Somente rejeições definitivas liberam a reserva.
      if ([400, 401, 403, 422].includes(mpResponse.status)) {
        await callSupabaseRpc(
          supabaseUrl,
          secretKey,
          'release_mp_subscription_reservation',
          {
            p_user_id: userId,
          },
        )

        creationStarted = false
      }

      return json({
        error: 'Não foi possível confirmar a criação da assinatura. Verifique sua conta antes de tentar novamente.',
      }, 502)
    }

    // Resposta positiva sem os dados necessários:
    // manter a reserva bloqueada para reconciliação.
    if (
      !result ||
      typeof result.id !== 'string' ||
      typeof result.init_point !== 'string'
    ) {
      return json({
        error: 'O Mercado Pago respondeu sem os dados necessários. A reserva foi mantida para verificação.',
      }, 502)
    }

    // 4. Confirma o ID no Supabase.
    const confirmed = await callSupabaseRpc(
      supabaseUrl,
      secretKey,
      'confirm_mp_subscription_creation',
      {
        p_user_id: userId,
        p_preapproval_id: result.id,
      },
    )

    if (!confirmed) {
      return json({
        error: 'A assinatura foi criada, mas não conseguimos confirmar seu registro. Não tente criar outra; será necessário verificar a assinatura.',
      }, 502)
    }

    creationStarted = false

    return json({
      id: result.id,
      checkout_url: result.init_point,
    })
  } catch (error) {
    console.error('Erro ao criar assinatura:', error)

    // Se a criação já começou, nunca liberar automaticamente.
    // Timeout ou falha de rede podem ocorrer após a criação no Mercado Pago.
    return json({
      error: creationStarted
        ? 'Não foi possível confirmar o resultado. A reserva foi mantida por segurança; não tente assinar novamente agora.'
        : 'Erro interno ao iniciar a assinatura.',
    }, 500)
  }
}
