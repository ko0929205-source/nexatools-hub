 
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

type AuthPageProps = {
  mode: 'login' | 'register'
}

export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate()
  const isRegister = mode === 'register'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (loading) return

    setMessage('')
    setError('')

    if (isRegister && password !== confirmPassword) {
      setError('As senhas não coincidem.')
      return
    }

    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.')
      return
    }

    setLoading(true)

    try {
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })

        if (error) throw error

        if (data.session) {
          navigate('/')
        } else {
          setMessage(
            'Cadastro iniciado! Confira seu e-mail para confirmar sua conta.',
          )
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) throw error

        navigate('/')
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir. Tente novamente.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="rounded-2xl border border-bd bg-sf p-5 sm:p-7">
        <Link to="/" className="text-sm text-ac">
          ← Voltar para ferramentas
        </Link>

        <h1 className="mt-5 text-2xl font-bold">
          {isRegister ? 'Criar sua conta' : 'Entrar no NexaTools'}
        </h1>

        <p className="mt-2 text-sm text-mt">
          {isRegister
            ? 'Crie sua conta para acompanhar os recursos da Nexa.'
            : 'Acesse sua conta NexaTools Hub.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
          <label className="grid gap-1 text-sm font-medium">
            E-mail
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-bd bg-bg px-3 py-3 text-tx outline-none focus:border-ac"
              placeholder="seu@email.com"
            />
          </label>

          <label className="grid gap-1 text-sm font-medium">
            Senha
            <input
              type="password"
              required
              minLength={8}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-bd bg-bg px-3 py-3 text-tx outline-none focus:border-ac"
              placeholder="Mínimo de 8 caracteres"
            />
          </label>

          {isRegister && (
            <label className="grid gap-1 text-sm font-medium">
              Confirmar senha
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-bd bg-bg px-3 py-3 text-tx outline-none focus:border-ac"
                placeholder="Digite a senha novamente"
              />
            </label>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-950/40 p-3 text-sm text-red-300"
            >
              {error}
            </p>
          )}

          {message && (
            <p
              role="status"
              className="rounded-lg bg-blue-950/40 p-3 text-sm text-blue-200"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-ac px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {loading
              ? 'Aguarde...'
              : isRegister
                ? 'Criar conta'
                : 'Entrar'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-mt">
          {isRegister ? 'Já tem uma conta?' : 'Ainda não tem conta?'}{' '}
          <Link
            to={isRegister ? '/entrar' : '/cadastro'}
            className="font-semibold text-ac"
          >
            {isRegister ? 'Entrar' : 'Criar conta'}
          </Link>
        </p>
      </div>
    </div>
  )
}
