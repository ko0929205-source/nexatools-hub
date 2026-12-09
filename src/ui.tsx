import { createContext, useCallback, useContext, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

export const inp = 'w-full rounded-xl border border-bd bg-bg px-3 py-2 text-tx outline-none focus:ring-2 focus:ring-ac'

type ToastFn = (msg: string, error?: boolean) => void
const ToastCtx = createContext<ToastFn>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ m: string; e: boolean } | null>(null)
  const timer = useRef(0)
  const show = useCallback<ToastFn>((m, e = false) => {
    setT({ m, e })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setT(null), 2200)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div role="status" aria-live="polite">
        {t && (
          <div className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl border bg-sf px-4 py-2 text-sm shadow-lg ${t.e ? 'border-red-400' : 'border-emerald-400'}`}>
            {t.m}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  )
}

export async function copyText(text: string, toast: ToastFn) {
  if (!text) return toast('Nada para copiar', true)
  try {
    await navigator.clipboard.writeText(text)
    toast('Copiado com sucesso!')
  } catch {
    toast('Não foi possível copiar', true)
  }
}

export function Btn({ ghost, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { ghost?: boolean }) {
  return (
    <button
      {...p}
      className={`rounded-xl border px-4 py-2 font-semibold transition hover:brightness-110 ${ghost ? 'border-bd bg-transparent text-tx' : 'border-ac bg-ac text-white'} ${className}`}
    />
  )
}
export function CopyButton({ get }: { get: () => string }) {
  const toast = useToast()
  return <Btn ghost type="button" onClick={() => copyText(get(), toast)}>Copiar resultado</Btn>
}
export const Out = ({ children, big }: { children?: ReactNode; big?: boolean }) => (
  <div data-testid="out" className={`min-h-11 whitespace-pre-wrap break-words rounded-xl border border-dashed border-bd bg-bg p-3 ${big ? 'text-center text-3xl font-bold tabular-nums' : ''}`}>{children}</div>
)
export const Stat = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="rounded-xl border border-bd bg-bg p-2 text-center">
    <b className="block text-xl">{value}</b>
    <span className="text-xs text-mt">{label}</span>
  </div>
)
export const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-2">{children}</div>
/** Orientação de preenchimento dos campos numéricos. */
export const NumHint = ({ extra }: { extra?: string }) => (
  <p className="text-xs text-mt">
    Use vírgula nos decimais (ex.: 10,50). Pontos de milhar são aceitos (ex.: 1.000,50).{extra ? ` ${extra}` : ''}
  </p>
)
