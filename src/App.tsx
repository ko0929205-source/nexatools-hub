import { useEffect } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Layout } from './components'
import { toolById, tools } from './data/tools'
import { Home, NotFound, Plans, StaticPage, ToolPage } from './pages/pages'

/** Redireciona links antigos (#id) da versão em HTML único para as URLs novas. */
function LegacyHash() {
  const nav = useNavigate()
  const { hash } = useLocation()
  useEffect(() => {
    const id = hash.slice(1)
    const t = toolById(id)
    if (t) nav('/' + t.slug, { replace: true })
    else if (['planos', 'sobre', 'contato', 'privacidade', 'termos'].includes(id)) nav('/' + id, { replace: true })
  }, [hash, nav])
  return null
}

export default function App() {
  return (
    <Layout>
      <LegacyHash />
      <Routes>
        <Route path="/" element={<Home />} />
        {tools.map((t) => <Route key={t.id} path={t.slug} element={<ToolPage />} />)}
        <Route path="planos" element={<Plans />} />
        <Route path="sobre" element={<StaticPage id="sobre" />} />
        <Route path="contato" element={<StaticPage id="contato" />} />
        <Route path="privacidade" element={<StaticPage id="privacidade" />} />
        <Route path="termos" element={<StaticPage id="termos" />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  )
}
