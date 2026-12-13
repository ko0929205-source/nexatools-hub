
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
  const { user } = useAuth()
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

    let active = true

    setLoading(true)
    setLoadFailed(false)
    setError('')

    async function loadProfile() {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('display_name')
          .eq('id', userId)
          .maybeSingle()

        if (!active) return

        if (error) {
          setLoadFailed(true)
          setError('Não foi possível carregar seu perfil. Atualize a página e tente novamente.')
        } else {
          const value = data?.display_name ?? ''
          setName(value)
          setSavedName(value)
        }
      } catch {
        if (!active) return
        setLoadFailed(true)
        setError('Não foi possível carregar seu perfil. Atualize a página e tente novamente.')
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
      setError(`Digite um nome com pelo menos ${MIN_NAME} caracteres.`)
      return
    }

    if (value.length > MAX_NAME) {
      setError(`O nome pode ter no máximo ${MAX_NAME} caracteres.`)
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
      setError('Não foi possível salvar seu nome. Tente novamente.')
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
      setError('Não foi possível sair da conta. Tente novamente.')
    } finally {
      setSigningOut(false)
    }
  }

  const canEdit = !loading && !loadFailed
  const changed = clean(name) !== savedName

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="rounded-2xl border border-bd bg-sf p-5 sm:p-7">
        <Link to="/" className="text-sm text-ac">
          ← Voltar para ferramentas
        </Link>

        <h1 className="mt-5 text-2xl font-bold">Minha conta</h1>

        <p className="mt-2 text-sm text-mt">
          Veja seus dados e atualize seu nome de exibição.
        </p>

        <div className="mt-6 grid gap-1 text-sm">
          <span className="font-medium">E-mail</span>
          <div
            data-testid="account-email"
            className="break-all rounded-xl border border-bd bg-bg px-3 py-3 text-mt"
          >
            {user?.email}
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 grid gap-4">
          <label className="grid gap-1 text-sm font-medium">
            Nome de exibição
            <input
              type="text"
              value={name}
              maxLength={MAX_NAME}
              disabled={!canEdit}
              autoComplete="nickname"
              onChange={(event) => {
                setName(event.target.value)
                setMessage('')
              }}
              className={inp + ' disabled:opacity-60'}
              placeholder={loading ? 'Carregando…' : 'Como você quer ser chamado'}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-red-950/40 p-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {message && (
            <p role="status" className="rounded-lg bg-blue-950/40 p-3 text-sm text-blue-200">
              {message}
            </p>
          )}

          <Btn
            type="submit"
            disabled={!canEdit || saving || !changed}
            className="disabled:opacity-60"
          >
            {saving ? 'Salvando...' : 'Salvar nome'}
          </Btn>
        </form>

        <hr className="my-6 border-bd" />

        <Btn
          ghost
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="w-full disabled:opacity-60"
        >
          {signingOut ? 'Saindo...' : 'Sair da conta'}
        </Btn>
      </div>
    </div>
  )
}
