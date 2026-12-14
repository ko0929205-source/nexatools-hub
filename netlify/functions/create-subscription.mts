
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export default async (req: Request): Promise<Response> => {
  try {
    if (req.method !== 'POST') {
      return json({ error: 'Método não permitido.' }, 405)
    }

    // Bloqueia cobranças na produção durante os testes.
    if (process.env.CONTEXT === 'production') {
      return json({ error: 'Integração em fase de testes.' }, 403)
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN

    if (!supabaseUrl || !supabaseAnonKey || !accessToken) {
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

    if (!user.id || !user.email || !user.email_confirmed_at) {
      return json({ error: 'Confirme seu e-mail antes de assinar.' }, 403)
    }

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

    // E-mail de comprador de teste somente em Deploy Preview.
    let payerEmail = user.email

    if (
      process.env.CONTEXT === 'deploy-preview' &&
      body?.payer_email
    ) {
      if (
        typeof body.payer_email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.payer_email)
      ) {
        return json({ error: 'E-mail de teste inválido.' }, 400)
      }

      payerEmail = body.payer_email
    }

    const isAnnual = plan === 'annual'

    const amount = isAnnual ? 119.90 : 14.90

    const payload = {
      reason: isAnnual
        ? 'NexaTools Hub Premium Anual'
        : 'NexaTools Hub Premium Mensal',
      external_reference: user.id,
      payer_email: payerEmail,
      auto_recurring: {
        frequency: isAnnual ? 12 : 1,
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

    const result = await mpResponse.json()

    if (!mpResponse.ok) {
      console.error('Mercado Pago:', mpResponse.status, result)

      return json({
        error: 'Não foi possível iniciar a assinatura.',
      }, 502)
    }

    if (!result.id || !result.init_point) {
      return json({
        error: 'Resposta inválida do Mercado Pago.',
      }, 502)
    }

    return json({
      id: result.id,
      checkout_url: result.init_point,
    })
  } catch (error) {
    console.error('Erro ao criar assinatura:', error)

    return json({
      error: 'Erro interno ao iniciar a assinatura.',
    }, 500)
  }
}
