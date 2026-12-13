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

export const useAuth = () => useContext(AuthCtx