// Netlify Function: ponte segura entre o NexaTools Hub e o Google Gemini.
// A chave GEMINI_API_KEY fica só no servidor (variável de ambiente da Netlify).
// Aceita apenas POST com JSON: { "prompt": "texto" }

const MODEL = 'gemini-3.8-flash'
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`
const MAX_PROMPT_CHARS = 500
const MAX_BODY_CHARS = 4096
const MAX_OUTPUT_TOKENS = 400
const TIMEOUT_MS = 25000
const WINDOW_MS = 60_000
const MAX_REQUESTS_PER_WINDOW = 5

// Limite simples por IP, em memória (proteção parcial; vale só por instância).
const hits = new Map<string, number[]>()

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      ...extra,
    },
  })
}

function tooMany(ip: string): boolean {
  const now = Date.now()
  if (hits.size > 1000) hits.clear()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > MAX_REQUESTS_PER_WINDOW
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return json({ error: 'Use o método POST.' }, 405, { Allow: 'POST' })
  }

  const contentType = (req.headers.get('content-type') ?? '').toLowerCase()
  if (!contentType.includes('application/json')) {
    return json({ error: 'Envie o corpo como application/json.' }, 415)
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    console.error('GEMINI_API_KEY não encontrada no ambiente da função.')
    return json({ error: 'Serviço de IA não configurado.' }, 500)
  }

  const ip = req.headers.get('x-nf-client-connection-ip') ?? 'desconhecido'
  if (tooMany(ip)) {
    return json({ error: 'Muitas solicitações. Aguarde um minuto.' }, 429, { 'Retry-After': '60' })
  }

  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_CHARS) {
    return json({ error: 'Solicitação grande demais.' }, 413)
  }

  let prompt = ''
  try {
    const raw = await req.text()
    if (raw.length > MAX_BODY_CHARS) return json({ error: 'Solicitação grande demais.' }, 413)
    const body = JSON.parse(raw)
    prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : ''
  } catch {
    return json({ error: 'JSON inválido.' }, 400)
  }

  if (!prompt) return json({ error: 'Envie um texto em "prompt".' }, 400)
  if (prompt.length > MAX_PROMPT_CHARS) {
    return json({ error: `O texto pode ter no máximo ${MAX_PROMPT_CHARS} caracteres.` }, 413)
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: 'Responda em português do Brasil, de forma curta e objetiva.' }],
        },
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
      signal: controller.signal,
    })

    if (!res.ok) {
      console.error('Gemini respondeu com status', res.status)
      if (res.status === 429) {
        return json({ error: 'Limite gratuito da IA atingido. Tente mais tarde.' }, 429)
      }
      return json({ error: 'A IA não conseguiu responder agora.' }, 502)
    }

    const data = await res.json()
    const parts: { text?: string; thought?: boolean }[] =
      data?.candidates?.[0]?.content?.parts ?? []
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim()

    if (!text) return json({ error: 'A IA não retornou texto.' }, 502)
    return json({ text, model: MODEL })
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError'
    console.error('Falha ao chamar o Gemini:', aborted ? 'tempo esgotado' : 'erro de rede')
    return json(
      { error: aborted ? 'A IA demorou demais.' : 'Falha de conexão com a IA.' },
      aborted ? 504 : 502,
    )
  } finally {
    clearTimeout(timer)
  }
}
