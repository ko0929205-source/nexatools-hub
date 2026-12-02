import { useMemo, useState, Suspense, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AdSlot, ToolGrid } from '../components'
import { categories, toolBySlug, tools } from '../data/tools'
import { registry } from '../tools'
import { useSEO } from '../useSEO'
import { ToastProvider, inp } from '../ui'

export function Home() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('Todas')
  useSEO({
    title: 'NexaTools Hub – Suas ferramentas digitais em um só lugar',
    description: '15 ferramentas digitais gratuitas: contador de palavras, gerador de senhas, QR Code, calculadoras, conversores e mais.',
    path: '/',
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'NexaTools Hub', inLanguage: 'pt-BR', publisher: { '@type': 'Organization', name: 'Nexa Digital' } },
  })
  const s = q.toLowerCase().trim()
  const list = useMemo(() => tools.filter((t) => (cat === 'Todas' || t.category === cat) && (t.name + t.description + t.category).toLowerCase().includes(s)), [s, cat])
  const filtering = s !== '' || cat !== 'Todas'
  return (
    <div>
      <div className="py-7 text-center">
        <h1 className="mb-2 text-[clamp(1.7rem,6vw,2.6rem)] font-bold leading-tight">Suas ferramentas digitais em um só lugar</h1>
        <p className="mx-auto mb-4 max-w-xl text-mt">Simplifique suas tarefas com ferramentas gratuitas, rápidas e inteligentes</p>
        <input type="search" aria-label="Pesquisar ferramentas por nome ou categoria" placeholder="Pesquisar ferramentas…" className={inp + ' max-w-md'} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {['Todas', ...categories].map((c) => (
            <button key={c} aria-pressed={c === cat} onClick={() => setCat(c)} className={`rounded-xl border px-3.5 py-1.5 text-sm font-semibold ${c === cat ? 'border-ac bg-ac text-white' : 'border-bd text-tx'}`}>{c}</button>
          ))}
        </div>
      </div>
      {filtering ? (
        <section><h2 className="mb-3 text-xl font-semibold">Resultados</h2>{list.length ? <ToolGrid list={list} /> : <p className="text-mt">Nenhuma ferramenta encontrada.</p>}</section>
      ) : (
        <>
          <section><h2 className="mb-3 text-xl font-semibold">Mais populares</h2><ToolGrid list={tools.filter((t) => t.popular)} /></section>
          <AdSlot />
          {categories.map((c) => (
            <section key={c} className="mt-6"><h2 className="mb-3 text-xl font-semibold">{c}</h2><ToolGrid list={tools.filter((t) => t.category === c)} /></section>
          ))}
          <section className="mt-6"><h2 className="mb-3 text-xl font-semibold">Novidades</h2>
            <div className="grid gap-2 rounded-2xl border border-bd bg-sf p-4"><div>🚀 Lançamento com 15 ferramentas gratuitas.</div><div>🔜 Em breve: ferramentas exclusivas e plano Premium.</div></div>
          </section>
        </>
      )}
    </div>
  )
}

export function ToolPage() {
  const { slug } = useParams()
  const t = toolBySlug(slug)
  useSEO({
    title: t ? `${t.name} grátis online | NexaTools Hub` : 'Página não encontrada | NexaTools Hub',
    description: t ? t.description : 'A página procurada não existe.',
    path: '/' + (slug ?? ''),
    noindex: !t,
    jsonLd: t && { '@context': 'https://schema.org', '@type': 'WebApplication', name: t.name, description: t.description, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', inLanguage: 'pt-BR', offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' }, publisher: { '@type': 'Organization', name: 'Nexa Digital' } },
  })
  useEffect(() => { window.scrollTo(0, 0) }, [slug])
  if (!t) return <NotFound />
  const Tool = registry[t.id]
  return (
    <ToastProvider>
      <Link to="/" className="text-ac">← Todas as ferramentas</Link>
      <h1 className="my-2 text-3xl font-bold">{t.name}</h1>
      <p className="mb-4 text-mt">{t.description}</p>
      <div className="grid gap-3 rounded-2xl border border-bd bg-sf p-4">
        <Suspense fallback={<p className="text-mt">Carregando…</p>}><Tool /></Suspense>
      </div>
      <AdSlot />
      <h2 className="mb-2 mt-6 text-xl font-semibold">Como usar</h2>
      <ol className="list-decimal space-y-1 pl-5">{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <h2 className="mb-2 mt-6 text-xl font-semibold">Sobre esta ferramenta</h2>
      <p>{t.about}</p>
      <h2 className="mb-3 mt-6 text-xl font-semibold">Outras ferramentas</h2>
      <ToolGrid list={tools.filter((o) => o.category === t.category && o.id !== t.id).slice(0, 3)} />
    </ToastProvider>
  )
}

export function NotFound() {
  useSEO({ title: 'Página não encontrada | NexaTools Hub', description: 'A página procurada não existe.', path: '/404', noindex: true })
  return <div className="py-10 text-center"><h1 className="text-3xl font-bold">Página não encontrada</h1><p className="my-3 text-mt">O endereço não existe ou mudou.</p><Link to="/" className="text-ac">Voltar para o início</Link></div>
}

const STATIC: Record<string, { title: string; body: string[] }> = {
  sobre: { title: 'Sobre a Nexa Digital', body: ['A Nexa Digital é a empresa responsável pelo NexaTools Hub, uma plataforma que reúne ferramentas digitais gratuitas para resolver tarefas do dia a dia de forma rápida e simples.', 'Nosso objetivo é crescer com novas ferramentas, mantendo o foco em velocidade, privacidade e facilidade de uso.'] },
  contato:    { title: 'Contato', body: ['Fale com a equipe da Nexa Digital pelo e-mail oficial: nexadigital.hub2026@gmail.com.', 'Dúvidas, sugestões de novas ferramentas e parcerias são bem-vindas. Use o botão abaixo para enviar sua mensagem.'] },
  privacidade: { title: 'Política de Privacidade', body: ['As ferramentas processam seus dados no próprio navegador. Textos e valores digitados não são enviados aos nossos servidores.', 'O conversor de moedas consulta uma API pública de cotações; apenas essa consulta (sem seus dados) sai do navegador.', 'A lista de tarefas usa o armazenamento local do navegador. Se anúncios forem ativados no futuro, esta política será atualizada com informações sobre cookies de terceiros.', 'Modelo inicial: revise com um profissional jurídico e a LGPD antes do lançamento.'] },
  termos: { title: 'Termos de Uso', body: ['As ferramentas são oferecidas gratuitamente, no estado em que se encontram, sem garantia de resultados. Simulações financeiras são educativas e não constituem recomendação.', 'Modelo inicial: revise com um profissional jurídico antes do lançamento.'] },
}
export function StaticPage({ id }: { id: keyof typeof STATIC }) {
  const p = STATIC[id]
  useSEO({ title: `${p.title} | NexaTools Hub`, description: p.body[0].slice(0, 155), path: '/' + id })
  return <div><h1 className="mb-3 text-3xl font-bold">{p.title}</h1>{p.body.map((b) => <p key={b} className="mb-3">{b}</p>)} {id === 'contato' && <a href="mailto:nexadigital.hub2026@gmail.com" className="mt-2 inline-block rounded-xl bg-ac px-5 py-2.5 font-semibold text-white">Enviar e-mail</a>}</div>
}

export function Plans() {
  useSEO({ title: 'Planos e preços | NexaTools Hub', description: 'Plano gratuito com todas as ferramentas e plano Premium em breve.', path: '/planos' })
  return (
    <div>
      <h1 className="mb-1 text-3xl font-bold">Planos e preços</h1>
      <p className="mb-4 text-sm text-mt">Estrutura preparada para o futuro. Nenhum pagamento está ativo nesta versão.</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
        <div className="grid gap-2 rounded-2xl border border-bd bg-sf p-4"><h2 className="text-xl font-semibold">Grátis</h2><div className="text-3xl font-bold">R$ 0</div><p>As 15 ferramentas, sem cadastro. Com espaços de anúncio no futuro.</p><span className="text-xs uppercase text-ac">Disponível agora</span></div>
        <div className="grid gap-2 rounded-2xl border border-bd bg-sf p-4"><h2 className="text-xl font-semibold">Premium</h2><div className="text-3xl font-bold">Em breve</div><p>Sem anúncios, ferramentas exclusivas e recursos avançados.</p><span className="text-xs uppercase text-ac">Em desenvolvimento</span></div>
      </div>
    </div>
  )
}
