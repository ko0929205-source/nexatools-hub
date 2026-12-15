
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Navigate } from 'react-router-dom'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'

type AuthState = {
  user: User | null
  session: Session | null
  loading: boolean
  isPremium: boolean | null
  premiumLoading: boolean
}

const AuthCtx = createContext<AuthState>({
  user: null,
  session: null,
  loading: true,
  isPremium: null,
  premiumLoading: true,
})

export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    loading: true,
    isPremium: null,
    premiumLoading: true,
  })

  const currentUserIdRef = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    let authEventReceived = false

    const { data: sub } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        authEventReceived = true

        const user = session?.user ?? null
        currentUserIdRef.current = user?.id ?? null

        if (active) {
          setState({
            session,
            user,
            loading: false,
            isPremium: null,
            premiumLoading: !!user,
          })
        }
      },
    )

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active || authEventReceived) return

        const session = error ? null : data.session
        const user = session?.user ?? null

        currentUserIdRef.current = user?.id ?? null

        setState({
          session,
          user,
          loading: false,
          isPremium: null,
          premiumLoading: !!user,
        })
      })
      .catch(() => {
        if (!active || authEventReceived) return

        currentUserIdRef.current = null

        setState({
          session: null,
          user: null,
          loading: false,
          isPremium: null,
          premiumLoading: false,
        })
      })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const userId = state.user?.id

  useEffect(() => {
    let active = true

    if (!userId) {
      setState((current) => ({
        ...current,
        isPremium: false,
        premiumLoading: false,
      }))

      return
    }

    setState((current) => ({
      ...current,
      isPremium: null,
      premiumLoading: true,
    }))

    async function checkPremium() {
      try {
        const { data, error } = await supabase.rpc('is_premium')

        if (!active || currentUserIdRef.current !== userId) return

        setState((current) => ({
          ...current,
          isPremium: error ? null : data === true,
          premiumLoading: false,
        }))
      } catch {
        if (!active || currentUserIdRef.current !== userId) return

        setState((current) => ({
          ...current,
          isPremium: null,
          premiumLoading: false,
        }))
      }
    }

    void checkPremium()

    return () => {
      active = false
    }
  }, [userId])

  return (
    <AuthCtx.Provider value={state}>
      {children}
    </AuthCtx.Provider>
  )
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <p role="status" className="py-10 text-center text-mt">
        Carregando…
      </p>
    )
  }

  if (!user) {
    return <Navigate to="/entrar" replace />
  }

  return <>{children}</>
}
