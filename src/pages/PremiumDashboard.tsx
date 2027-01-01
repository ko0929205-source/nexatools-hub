
import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { useSEO } from '../useSEO'

export function PremiumDashboard() {
  const { user } = useAuth()

  useSEO({
    title: 'Painel Premium | NexaTools Hub',
    description: 'Seu espaço exclusivo de produtividade no NexaTools Hub.',
    path: '/painel-premium',
    noindex: true,
  })

  const sections = [
    {
      title: 'Ferramentas exclusivas',
      description: 'Acesse recursos avançados para seus projetos.',
      icon: '🧮',
      status: 'Em desenvolvimento',
    },
    {
      title: 'Histórico',
      description: 'Consulte e organize seus resultados salvos.',
      icon: '📋',
      status: 'Em desenvolvimento',
    },
    {
      title: 'Favoritos',
      description: 'Encontre rapidamente suas ferramentas favoritas.',
      icon: '⭐',
      status: 'Em desenvolvimento',
    },
    {
      title: 'Relatórios',
      description: 'Organize seus dados e acompanhe resultados.',
      icon: '📊',
      status: 'Em desenvolvimento',
    },
  ]

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-ac">
          NexaTools Hub
        </p>

        <h1 className="mt-2 text-3xl font-extrabold text-tx">
          Painel Premium
        </h1>

        <p className="mt-2 text-sm text-mt">
          Bem-vindo ao seu espaço exclusivo.
        </p>
      </header>

      <div className="rounded-2xl border border-ac/30 bg-sf p-5">
        <p className="text-sm text-mt">Conta conectada</p>
        <p className="mt-1 break-all font-semibold text-tx">
          {user?.email ?? 'Conta NexaTools'}
        </p>
        <p className="mt-3 font-bold text-green-400">
          ✦ Área Premium
        </p>
      </div>

      <div>
        <h2 className="mb-3 text-xl font-bold text-tx">
          Seu espaço de trabalho
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {sections.map((section) => (
            <article
              key={section.title}
              className="rounded-2xl border border-bd bg-sf p-5"
            >
              <div className="text-2xl">{section.icon}</div>

              <h3 className="mt-3 font-bold text-tx">
                {section.title}
              </h3>

              <p className="mt-2 text-sm text-mt">
                {section.description}
              </p>

              <p className="mt-4 text-xs font-semibold text-ac">
                {section.status}
              </p>
            </article>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-bd bg-sf p-5">
        <h2 className="font-bold text-tx">Precisa de outra ferramenta?</h2>

        <p className="mt-2 text-sm text-mt">
          Continue utilizando as ferramentas gratuitas do NexaTools Hub.
        </p>

        <Link
          to="/"
          className="mt-4 inline-block font-semibold text-ac hover:underline"
        >
          Explorar ferramentas →
        </Link>
      </div>
    </section>
  )
}
