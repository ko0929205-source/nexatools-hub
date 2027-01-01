
import { useEffect } from 'react'
import { Route, Routes, useLocation, useNavigate, Navigate } from 'react-router-dom'
import { Layout } from './components'
import { toolById } from './data/tools'
import { Home, NotFound, Plans, StaticPage, ToolPage } from './pages/pages'
import { AuthPage } from './pages/AuthPage'
import { AccountPage } from './pages/AccountPage'
import { PremiumDashboard } from './pages/PremiumDashboard'
import { AuthProvider, RequireAuth, useAuth } from './auth'

function LegacyHash() {
  const nav = useNavigate()
  const { hash } = useLocation()

  useEffect(() => {
    const id = hash.slice(1)
    const t = toolById(id)

    if (t) nav('/' + t.slug, { replace: true })
    else if (['planos', 'sobre', 'contato', 'privacidade', 'termos'].includes(id)) {
      nav('/' + id, { replace: true })
    }
  }, [hash, nav])

  return null
}

function RequirePremium({ children }: { children: React.ReactNode }) {
  const { isPremium, premiumLoading } = useAuth()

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

  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <Layout>
        <LegacyHash />

        <Routes>
          <Route path="/" element={<Home />} />
          <Route path=":slug" element={<ToolPage />} />
          <Route path="planos" element={<Plans />} />
          <Route path="sobre" element={<StaticPage id="sobre" />} />
          <Route path="contato" element={<StaticPage id="contato" />} />
          <Route path="privacidade" element={<StaticPage id="privacidade" />} />
          <Route path="termos" element={<StaticPage id="termos" />} />
          <Route path="entrar" element={<AuthPage mode="login" />} />
          <Route path="cadastro" element={<AuthPage mode="register" />} />

          <Route
            path="minha-conta"
            element={
              <RequireAuth>
                <AccountPage />
              </RequireAuth>
            }
          />

          <Route
            path="painel-premium"
            element={
              <RequireAuth>
                <RequirePremium>
                  <PremiumDashboard />
                </RequirePremium>
              </RequireAuth>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </AuthProvider>
  )
}

