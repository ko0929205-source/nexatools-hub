
import { Link, NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Tool } from './data/tools'
import { useAuth } from './auth'

export function Layout({ children }: { children: ReactNode }) {
  const { user, loading, isPremium, premiumLoading } = useAuth()

  const nav = ({ isActive }: { isActive: boolean }) =>
    isActive ? 'text-ac' : 'text-mt hover:text-ac'

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-bd bg-sf px-4 py-2.5">
        <Link to="/" className="flex items-center gap-2 text-lg font-extrabold text-tx no-underline">
          <i className="inline-block size-6 rounded-md bg-gradient-to-br from-ac to-cyan-400 shadow-[0_0_14px_#2f6bff88]" aria-hidden />
          NexaTools Hub
        </Link>

        <nav aria-label="Principal" className="ml-auto flex flex-wrap gap-4 text-sm">
          <NavLink to="/" end className={nav}>Ferramentas</NavLink>
          <NavLink to="/planos" className={nav}>Planos</NavLink>
          <NavLink to="/sobre" className={nav}>Sobre</NavLink>
          <NavLink to="/contato" className={nav}>Contato</NavLink>

          {!loading && (
  <>
    <NavLink to={user ? '/minha-conta' : '/entrar'} className={nav}>
      {user ? 'Minha conta' : 'Entrar'}
    </NavLink>

    {user && !premiumLoading && isPremium === true && (
      <NavLink to="/painel-premium" className={nav}>
        Painel Premium
      </NavLink>
    )}
  </>
)}
        </nav>
      </header>

      <main className="fadein mx-auto max-w-4xl px-4 pb-10 pt-5">
        {children}
      </main>

      <footer className="border-t border-bd px-4 py-5 text-center text-sm text-mt">
        <div>© 2026 Nexa Digital · NexaTools Hub</div>
        <nav aria-label="Rodapé" className="mt-1 flex flex-wrap justify-center gap-3">
          <Link to="/sobre">Sobre</Link>
          <Link to="/contato">Contato</Link>
          <Link to="/privacidade">Privacidade</Link>
          <Link to="/termos">Termos de Uso</Link>
        </nav>
      </footer>
    </div>
  )
}

export const ToolCard = ({ t }: { t: Tool }) => (
  <Link to={'/' + t.slug} className="block rounded-2xl border border-bd bg-sf p-3.5 text-tx no-underline transition hover:-translate-y-0.5 hover:border-ac">
    <span className="block text-2xl" aria-hidden>{t.icon}</span>
    <span className="text-[0.7rem] uppercase tracking-wider text-ac">{t.category}</span>
    <b className="block">{t.name}</b>
    <span className="text-sm text-mt">{t.description}</span>
  </Link>
)

export const ToolGrid = ({ list }: { list: Tool[] }) => (
  <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
    {list.map((t) => <ToolCard key={t.id} t={t} />)}
  </div>
)

/** Espaço reservado para anúncios. Troque por o código oficial do AdSense somente após aprovação. */
export const AdSlot = () => (
  <div className="my-5 rounded-xl border border-dashed border-bd p-3.5 text-center text-xs text-mt">
    Espaço reservado para Google AdSense
  </div>
)

