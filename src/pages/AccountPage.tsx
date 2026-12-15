

import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { Btn, inp } from '../ui'
import { useSEO } from '../useSEO'

const MIN_NAME = 2
const MAX_NAME = 60

const clean = (value: string) => value.trim().replace(/\s+/g, ' ')

export function AccountPage() {
  const { user, isPremium, premiumLoading } = useAuth()
  const navigate = useNavigate()
  const userId = user?.id

  useSEO({
    title: 'Minha conta | NexaTools Hub',
    description: 'Gerencie sua conta no NexaTools Hub.',
    path: '/minha-conta',
    noindex: true,
  })

  const [name, setName] = useState('')
  const [savedName, setSavedName] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!userId) return

    const id = userId
    let active = true

    setLoading(true)
    setLoadFailed(false)
    setError('')

    async function loadProfile() {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('display_name')
          .eq('id', id)
          .maybeSingle()

        if (!active) return

        if (error) {
          setLoadFailed(true)
          setError(
            'Não foi possível carregar seu perfil. Atualize a página e tente novamente.',
          )
        } else {
          const value = data?.display_name ?? ''
          setName(value)
          setSavedName(value)
        }
      } catch {
        if (!active) return

        setLoadFailed(true)
        setError(
          'Não foi possível carregar seu perfil. Atualize a página e tente novamente.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadProfile()

    return () => {
      active = false
    }
  }, [userId])

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!userId || saving) return

    setMessage('')
    setError('')

    const value = clean(name)

    if (value.length < MIN_NAME) {
      setError('O nome precisa ter pelo menos 2 caracteres.')
      return
    }

    if (value.length > MAX_NAME) {
      setError('O nome pode ter no máximo 60 caracteres.')
      return
    }

    setSaving(true)

    try {
      const { error: saveError } = await supabase
        .from('profiles')
        .upsert(
          { id: userId, display_name: value },
          { onConflict: 'id' },
        )

      if (saveError) {
        setError('Não foi possível salvar seu nome. Tente novamente.')
        return
      }

      setName(value)
      setSavedName(value)
      setMessage('Nome atualizado com sucesso!')
    } catch {
      setError('Ocorreu um erro ao salvar. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSignOut() {
    if (signingOut) return

    setError('')
    setMessage('')
    setSigningOut(true)

    try {
      const { error: outError } = await supabase.auth.signOut()

      if (outError) {
        setError('Não foi possível sair da conta. Tente novamente.')
        return
      }

      navigate('/', { replace: true })
    } catch {
      setError('Ocorreu um erro ao sair da conta.')
    } finally {
      setSigningOut(false)
    }
  }

  const canEdit = !loading && !loadFailed
  const changed = clean(name) !== savedName

  return (
    <section className="mx-auto max-w-xl space-y-5">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-ac">
          NexaTools Hub
        </p>

        <h1 className="mt-1 text-3xl font-extrabold text-tx">
          Minha conta
        </h1>

        <p className="mt-2 text-sm text-mt">
          Gerencie suas informações e acompanhe seu plano.
        </p>
      </div>

      <div className="rounded-2xl border border-bd bg-sf p-5">
        <h2 className="text-lg font-bold text-tx">
          Dados da conta
        </h2>

        <div className="mt-4 space-y-2">
          <label className="block text-sm font-medium text-mt">
            E-mail
          </label>

          <div className="break-all rounded-xl border border-bd bg-bg px-3 py-3 text-tx">
            {user?.email ?? '—'}
          </div>

          <p className="text-xs text-mt">
            Este é o e-mail usado para entrar na sua conta.
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-3">
          <label
            htmlFor="display-name"
            className="block text-sm font-medium text-mt"
          >
            Nome de exibição
          </label>

          <input
            id="display-name"
            type="text"
            className={inp}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Digite seu nome"
            minLength={MIN_NAME}
            maxLength={MAX_NAME}
            disabled={!canEdit || saving}
          />

          <p className="text-xs text-mt">
            De 2 a 60 caracteres.
          </p>

          {loading && (
            <p className="text-sm text-mt" role="status">
              Carregando seus dados...
            </p>
          )}

          {error && (
            <p className="text-sm text-red-400" role="alert">
              {error}
            </p>
          )}

          {message && (
            <p className="text-sm text-green-400" role="status">
              {message}
            </p>
          )}

          <Btn
            type="submit"
            disabled={!canEdit || saving || !changed}
          >
            {saving ? 'Salvando...' : 'Salvar alterações'}
          </Btn>
        </form>
      </div>

      <div className="rounded-2xl border border-bd bg-sf p-5">
        <h2 className="text-lg font-bold text-tx">
          Seu plano
        </h2>

        {premiumLoading ? (
          <p className="mt-2 text-sm text-mt" role="status">
            Verificando seu plano...
          </p>
        ) : isPremium === true ? (
          <>
            <p className="mt-3 font-semibold text-green-400">
              ✓ Premium ativo
            </p>

            <p className="mt-1 text-sm text-mt">
              Sua conta possui acesso aos recursos Premium.
            </p>
          </>
        ) : isPremium === false ? (
          <>
            <p className="mt-3 text-sm text-mt">
              Você está utilizando o plano gratuito.
            </p>

            <Link
              to="/planos"
              className="mt-3 inline-block font-semibold text-ac"
            >
              Conhecer os planos Premium →
            </Link>
          </>
        ) : (
          <p className="mt-3 text-sm text-red-400">
            Não foi possível verificar seu plano. Tente atualizar a página.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-bd bg-sf p-5">
        <h2 className="text-lg font-bold text-tx">
          Segurança
        </h2>

        <p className="mt-2 text-sm text-mt">
          Encerre sua sessão neste dispositivo quando desejar.
        </p>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="mt-4 rounded-xl border border-bd px-4 py-3 font-semibold text-tx transition hover:bg-bg disabled:cursor-not-allowed disabled:opacity-50"
        >
          {signingOut ? 'Saindo...' : 'Sair da conta'}
        </button>
      </div>
    </section>
  )
}

