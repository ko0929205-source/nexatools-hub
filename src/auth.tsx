import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'

type AuthState = {
  user: User | null
  session: Session | null
  loading: boolean
}

const AuthCtx = createContext<AuthState>({
  user: null,
  session: null,
  loading: true,
})

export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    loading: true,
  })

  useEffect(() => {
    let active = true
    let authEventReceived = false

    const { data: sub } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        authEventReceived = true
        if (active) {
          setState({
            session,
            user: session?.user ?? null,
            loading: false,
          })
        }
      },
    )

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authEventReceived) return

      const session = error ? null : data.session

      setState({
        session,
        user: session?.user ?? null,
        loading: false,
      })
    }).catch(() => {
      if (!active || authEventReceived) return

      setState({
        session: null,
        user: null,
        loading: false,
      })
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  return (
    <AuthCtx.Provider value={state}>
      {children}
    </AuthCtx.Provider>
  )
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <p role="status" className="py-10 text-center text-mt">Carregando…</p>
  }

  if (!user) {
    return <Navigate to="/entrar" replace />
  }

  return <>{children}</>
}