
import { useMemo, useState, Suspense, useEffect } from 'react'
import { Link, useParams, Navigate } from 'react-router-dom'
import { AdSlot, ToolGrid } from '../components'
import { categories, toolBySlug, tools } from '../data/tools'
import { registry } from '../tools'
import { useSEO } from '../useSEO'
import { ToastProvider, inp } from '../ui'
import { PrivacyPolicy } from '../privacy'
import { TermsOfUse } from '../terms'
import { useAuth } from '../auth'

export function Home() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('Todas')

  useSEO({
    title: 'NexaTools Hub – Suas ferramentas digitais em um só lugar',
    description: `${tools.length} ferramentas digitais: contador de palavras, gerador de senhas, QR Code, calculadoras, conversores e mais.`,
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'NexaTools Hub',
      inLanguage: 'pt-BR',
      publisher: { '@type': 'Organization', name: 'Nexa Digital' },
    },
  })

  const s = q.toLowerCase().trim()

  const list = useMemo(
    () =>
      tools.filter(
        (t) =>
          (cat === 'Todas' || t.category === cat) &&
          (t.name + t.description + t.category).toLowerCase().includes(s),
      ),
    [s, cat],
  )

  const filtering = s !== '' || cat !== 'Todas'

  return (
    <div>
      <div className="py-7 text-center">
        <h1 className="mb-2 text-[clamp(1.7rem,6vw,2.6rem)] font-bold leading-tight">
          Suas ferramentas digitais em um só lugar
        </h1>

        <p className="mx-auto mb-4 max-w-xl text-mt">
          Simplifique suas tarefas com ferramentas gratuitas, rápidas e inteligentes
        </p>

        <input
          type="search"
          aria-label="Pesquisar ferramentas por nome ou categoria"
          placeholder="Pesquisar ferramentas…"
          className={inp + ' max-w-md'}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {['Todas', ...categories].map((c) => (
            <button
              key={c}
              aria-pressed={c === cat}
              onClick={() => setCat(c)}
              className={`rounded-xl border px-3.5 py-1.5 text-sm font-semibold ${
                c === cat
                  ? 'border-ac bg-ac text-white'
                  : 'border-bd text-tx'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtering ? (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Resultados</h2>
          {list.length ? (
            <ToolGrid list={list} />
          ) : (
            <p className="text-mt">Nenhuma ferramenta encontrada.</p>
          )}
        </section>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-xl font-semibold">Mais populares</h2>
            <ToolGrid list={tools.filter((t) => t.popular)} />
          </section>

          <AdSlot />

          {categories.map((c) => {
            // As ferramentas populares já aparecem em "Mais populares".
            const rest = tools.filter((t) => t.category === c && !t.popular)

            if (!rest.length) return null

            return (
              <section key={c} className="mt-6">
                <h2 className="mb-3 text-xl font-semibold">{c}</h2>
                <ToolGrid list={rest} />
              </section>
            )
          })}

          <section className="mt-6">
            <h2 className="mb-3 text-xl font-semibold">Novidades</h2>
            <div className="grid gap-2 rounded-2xl border border-bd bg-sf p-4">
              <div>🔜 Em breve: ferramentas exclusivas e plano Premium.</div>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="mb-2 text-2xl font-bold">
              Perguntas frequentes
            </h2>

            <p className="mb-4 text-sm text-muted">
              Tire suas dúvidas sobre o NexaTools Hub.
            </p>

            <div className="space-y-3">
              <details className="rounded-xl border border-bd bg-sf p-4">
                <summary className="cursor-pointer font-semibold">
                  O que é o NexaTools Hub?
                </summary>
                <p className="mt-3 text-sm">
                  É uma plataforma que reúne ferramentas digitais para
                  facilitar tarefas do dia a dia.
                </p>
              </details>

              <details className="rounded-xl border border-bd bg-sf p-4">
                <summary className="cursor-pointer font-semibold">
                  As ferramentas são gratuitas?
                </summary>
                <p className="mt-3 text-sm">
                  Sim. O NexaTools Hub oferece ferramentas gratuitas.
                  Algumas ferramentas e recursos serão exclusivos do Premium.
                </p>
              </details>

              <details className="rounded-xl border border-bd bg-sf p-4">
                <summary className="cursor-pointer font-semibold">
                  Como funciona o Premium?
                </summary>
                <p className="mt-3 text-sm">
                  O Premium será um plano de assinatura com ferramentas
                  exclusivas e recursos avançados.
                </p>
              </details>

              <details className="rounded-xl border border-bd bg-sf p-4">
                <summary className="cursor-pointer font-semibold">
                  Quais são os benefícios do Premium?
                </summary>
                <p className="mt-3 text-sm">
                  Entre os benefícios previstos estão ferramentas
                  profissionais, histórico, favoritos, simulações e
                  exportação de arquivos.
                </p>
              </details>

              <details className="rounded-xl border border-bd bg-sf p-4">
                <summary className="cursor-pointer font-semibold">
                  O Premium terá anúncios?
                </summary>
                <p className="mt-3 text-sm">
                  Não. A experiência Premium será sem anúncios.
                </p>
              </details>

              <details className="rounded-xl border border-bd bg-sf p-4">
                <summary className="cursor-pointer font-semibold">
                  Posso acessar pelo celular?
                </summary>
                <p className="mt-3 text-sm">
                  Sim. Você pode acessar o NexaTools Hub pelo navegador
                  do seu celular, tablet ou computador.
                </p>
              </details>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export function ToolPage() {
  const { slug } = useParams()
  const t = toolBySlug(slug)

  const isPremiumTool = t?.id === 'calculadora-preco-venda'

  const {
    user,
    loading,
    isPremium,
    premiumLoading,
  } = useAuth()

  useSEO({
    title: t
      ? isPremiumTool
        ? `${t.name} | NexaTools Hub Premium`
        : `${t.name} grátis online | NexaTools Hub`
      : 'Página não encontrada | NexaTools Hub',

    description: t ? t.description : 'A página procurada não existe.',
    path: '/' + (slug ?? ''),
    noindex: !t || isPremiumTool,

    jsonLd:
      t && {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: t.name,
        description: t.description,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        inLanguage: 'pt-BR',

        ...(isPremiumTool
          ? {}
          : {
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'BRL',
              },
            }),

        publisher: { '@type': 'Organization', name: 'Nexa Digital' },
      },
  })

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [slug])

  if (!t) return <NotFound />

  // Proteção exclusiva da calculadora profissional de preço de venda.
  if (isPremiumTool) {
    if (loading) {
      return (
        <p role="status" className="py-10 text-center text-mt">
          Verificando sua conta…
        </p>
      )
    }

    if (!user) {
      return <Navigate to="/entrar" replace />
    }

    if (premiumLoading) {
      return (
        <p role="status" className="py-10 text-center text-mt">
          Verificando seu acesso Premium…
        </p>
      )
    }

    if (isPremium === false) {
      return <Navigate to="/planos" replace />
    }

    if (isPremium !== true) {
      return (
        <p role="alert" className="py-10 text-center text-red-400">
          Não foi possível verificar seu acesso Premium. Atualize a página e tente novamente.
        </p>
      )
    }
  }

  const Tool = registry[t.id]

  if (!Tool) return <NotFound />

  return (
    <ToastProvider>
      <Link to="/" className="text-ac">
        ← Todas as ferramentas
      </Link>

      <h1 className="my-2 text-3xl font-bold">{t.name}</h1>
      <p className="mb-4 text-mt">{t.description}</p>

      <div className="grid gap-3 rounded-2xl border border-bd bg-sf p-4">
        <Suspense fallback={<p className="text-mt">Carregando…</p>}>
          <Tool />
        </Suspense>
      </div>

      {!isPremiumTool && <AdSlot />}

      <h2 className="mb-2 mt-6 text-xl font-semibold">Como usar</h2>
      <ol className="list-decimal space-y-1 pl-5">
        {t.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>

      <h2 className="mb-2 mt-6 text-xl font-semibold">
        Sobre esta ferramenta
      </h2>
      <p>{t.about}</p>

      <h2 className="mb-3 mt-6 text-xl font-semibold">Outras ferramentas</h2>
      <ToolGrid
        list={tools
          .filter((o) => o.category === t.category && o.id !== t.id)
          .slice(0, 3)}
      />
    </ToastProvider>
  )
}

export function NotFound() {
  useSEO({
    title: 'Página não encontrada | NexaTools Hub',
    description: 'A página procurada não existe.',
    path: '/404',
    noindex: true,
  })

  return (
    <div className="py-10 text-center">
      <h1 className="text-3xl font-bold">Página não encontrada</h1>
      <p className="my-3 text-mt">O endereço não existe ou mudou.</p>
      <Link to="/" className="text-ac">
        Voltar para o início
      </Link>
    </div>
  )
}

const STATIC: Record<string, { title: string; body: string[] }> = {
  sobre: {
    title: 'Sobre a Nexa Digital',
    body: [
      'A Nexa Digital é a empresa responsável pelo NexaTools Hub, uma plataforma que reúne ferramentas digitais gratuitas para resolver tarefas do dia a dia de forma rápida e simples.',
      'Nosso objetivo é crescer com novas ferramentas, mantendo o foco em velocidade, privacidade e facilidade de uso.',
    ],
  },
  contato: {
    title: 'Contato',
    body: [
      'Fale com a equipe da Nexa Digital pelo e-mail oficial: nexadigital.hub2026@gmail.com.',
      'Dúvidas, sugestões de novas ferramentas e parcerias são bem-vindas. Use o botão abaixo para enviar sua mensagem.',
    ],
  },
  privacidade: {
    title: 'Política de Privacidade',
    body: [
      'Saiba como o NexaTools Hub, da Nexa Digital, trata dados pessoais, o armazenamento no navegador, os serviços externos e os seus direitos pela LGPD.',
    ],
  },
  termos: {
    title: 'Termos de Uso',
    body: [
      'Conheça as regras de uso do NexaTools Hub, da Nexa Digital: acesso, responsabilidades, propriedade intelectual e planos futuros.',
    ],
  },
}

export function StaticPage({ id }: { id: keyof typeof STATIC }) {
  const p = STATIC[id]

  useSEO({
    title: `${p.title} | NexaTools Hub`,
    description: p.body[0].slice(0, 155),
    path: '/' + id,
  })

  if (id === 'privacidade') return <PrivacyPolicy />
  if (id === 'termos') return <TermsOfUse />

  return (
    <div>
      <h1 className="mb-3 text-3xl font-bold">{p.title}</h1>

      {p.body.map((b) => (
        <p key={b} className="mb-3">
          {b}
        </p>
      ))}

      {id === 'contato' && (
        <a
          href="mailto:nexadigital.hub2026@gmail.com"
          className="mt-2 inline-block rounded-xl bg-ac px-5 py-2.5 font-semibold text-white"
        >
          Enviar e-mail
        </a>
      )}
    </div>
  )
}

export function Plans() {
  useSEO({
    title: 'Planos e preços | NexaTools Hub',
    description: 'Conheça os planos gratuitos e Premium do NexaTools Hub.',
    path: '/planos',
  })

  return (
    <div className="space-y-6">
      <div className="py-5 text-center">
        <span className="text-sm font-semibold uppercase tracking-wider text-ac">
          NexaTools Hub
        </span>

        <h1 className="mt-2 text-3xl font-bold">Escolha seu plano</h1>

        <p className="mx-auto mt-2 max-w-xl text-mt">
          Ferramentas digitais para facilitar seu dia.
          Comece gratuitamente e conheça os recursos Premium.
        </p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
        <div className="grid content-start gap-3 rounded-2xl border border-bd bg-sf p-5">
          <div>
            <h2 className="text-xl font-bold">Grátis</h2>
            <p className="mt-1 text-sm text-mt">
              Para tarefas do dia a dia.
            </p>
          </div>

          <div className="text-3xl font-bold">
            R$ 0
            <span className="text-sm font-normal text-mt"> / sempre</span>
          </div>

          <ul className="space-y-2 text-sm">
            <li>✓ Acesso às ferramentas gratuitas</li>
            <li>✓ Sem necessidade de cadastro para usar as ferramentas gratuitas</li>
            <li>✓ Acesso direto pelo navegador</li>
            <li>✓ Recursos essenciais</li>
          </ul>

          <span className="mt-2 rounded-xl bg-ac/10 px-4 py-3 text-center text-sm font-semibold text-ac">
            Disponível agora
          </span>
        </div>

        <div className="grid content-start gap-3 rounded-2xl border-2 border-ac bg-sf p-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-ac">
              Plano avançado
            </span>

            <h2 className="mt-1 text-xl font-bold">Premium mensal</h2>

            <p className="mt-1 text-sm text-mt">
              Mais recursos para sua rotina.
            </p>
          </div>

          <div className="text-3xl font-bold">
            R$ 14,90
            <span className="text-sm font-normal text-mt"> / mês</span>
          </div>

          <ul className="space-y-2 text-sm text-mt">
            <li>🔜 Experiência sem anúncios (planejado)</li>
            <li>🔜 Ferramentas exclusivas (planejadas)</li>
            <li>🔜 Recursos avançados (planejados)</li>
            <li>🔜 Novos recursos Premium conforme forem lançados</li>
          </ul>

          <button
            type="button"
            disabled
            className="mt-2 cursor-not-allowed rounded-xl bg-ac px-4 py-3 font-semibold text-white opacity-60"
          >
            Assinaturas em breve
          </button>
        </div>

        <div className="grid content-start gap-3 rounded-2xl border border-bd bg-sf p-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-ac">
              Melhor economia
            </span>

            <h2 className="mt-1 text-xl font-bold">Premium anual</h2>

            <p className="mt-1 text-sm text-mt">
              Para quem quer aproveitar por mais tempo.
            </p>
          </div>

          <div className="text-3xl font-bold">
            R$ 119,90
            <span className="text-sm font-normal text-mt"> / ano</span>
          </div>

          <p className="text-sm text-mt">
            Equivalente a aproximadamente R$ 9,99 por mês.
          </p>

          <ul className="space-y-2 text-sm text-mt">
            <li>🔜 Experiência sem anúncios (planejado)</li>
            <li>🔜 Ferramentas exclusivas (planejadas)</li>
            <li>🔜 Recursos avançados (planejados)</li>
            <li>🔜 Novos recursos Premium conforme forem lançados</li>
          </ul>

          <button
            type="button"
            disabled
            className="mt-2 cursor-not-allowed rounded-xl border border-bd px-4 py-3 font-semibold text-mt opacity-60"
          >
            Assinaturas em breve
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-bd bg-sf p-4 text-center">
        <h2 className="font-semibold">Estamos preparando o Premium</h2>

        <p className="mt-2 text-sm text-mt">
          Os preços já estão definidos, mas as assinaturas ainda estão
          em desenvolvimento. Nenhuma cobrança está ativa neste momento.
        </p>
      </div>
    </div>
  )
}
