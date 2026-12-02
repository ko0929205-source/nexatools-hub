import { useEffect, useRef, useState } from 'react'
import { Btn, CopyButton, Out, Row, Stat, inp, useToast } from '../ui'
import { countText } from '../lib/text'
import { SETS, generatePassword } from '../lib/password'
import { evaluate } from '../lib/math'
import { fmt } from '../lib/format'

export function WordCounter() {
  const [v, setV] = useState('')
  const s = countText(v)
  return (
    <div className="grid gap-3">
      <textarea aria-label="Texto" className={inp + ' min-h-36'} placeholder="Digite ou cole seu texto…" value={v} onChange={(e) => setV(e.target.value)} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Palavras" value={s.words} />
        <Stat label="Caracteres" value={s.chars} />
        <Stat label="Sem espaços" value={s.noSpaces} />
        <Stat label="Frases" value={s.sentences} />
        <Stat label="Leitura (min)" value={s.minutes} />
      </div>
    </div>
  )
}

const KINDS = [['a', 'minúsculas'], ['A', 'MAIÚSCULAS'], ['0', 'números'], ['s', 'símbolos']] as const
export function PasswordGenerator() {
  const toast = useToast()
  const [len, setLen] = useState(16)
  const [on, setOn] = useState<Record<string, boolean>>({ a: true, A: true, '0': true, s: true })
  const [out, setOut] = useState('')
  const gen = () => {
    const set = KINDS.filter(([k]) => on[k]).map(([k]) => SETS[k]).join('')
    if (!set) return toast('Selecione ao menos um tipo', true)
    setOut(generatePassword(len, set))
    toast('Senha gerada!')
  }
  return (
    <div className="grid gap-3">
      <label>Tamanho: <b>{len}</b>
        <input aria-label="Tamanho da senha" type="range" min={8} max={64} value={len} onChange={(e) => setLen(+e.target.value)} className="w-full" />
      </label>
      <Row>{KINDS.map(([k, l]) => (
        <label key={k} className="flex items-center gap-1">
          <input type="checkbox" checked={on[k]} onChange={(e) => setOn({ ...on, [k]: e.target.checked })} /> {l}
        </label>
      ))}</Row>
      <Row><Btn onClick={gen}>Gerar senha</Btn><CopyButton get={() => out} /></Row>
      <div data-testid="out" className="break-all rounded-xl border border-dashed border-bd bg-bg p-3 text-center font-mono text-xl">{out}</div>
    </div>
  )
}

const clock = (ms: number) => {
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000), c = Math.floor((ms % 1000) / 10)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`
}
export function Stopwatch() {
  const toast = useToast()
  const [ms, setMs] = useState(0)
  const [run, setRun] = useState(false)
  const [laps, setLaps] = useState<number[]>([])
  const t0 = useRef(0)
  const acc = useRef(0)
  useEffect(() => {
    if (!run) return
    const id = window.setInterval(() => setMs(acc.current + Date.now() - t0.current), 30)
    return () => window.clearInterval(id)
  }, [run])
  const toggle = () => {
    if (run) { acc.current += Date.now() - t0.current; setRun(false) }
    else { t0.current = Date.now(); setRun(true) }
  }
  const reset = () => { acc.current = 0; setMs(0); setRun(false); setLaps([]) }
  const lap = () => (ms ? setLaps([...laps, ms]) : toast('Inicie primeiro', true))
  return (
    <div className="grid gap-3">
      <div data-testid="clock" className="text-center text-4xl font-bold tabular-nums">{clock(ms)}</div>
      <Row>
        <Btn onClick={toggle}>{run ? 'Pausar' : ms ? 'Continuar' : 'Iniciar'}</Btn>
        <Btn ghost onClick={lap}>Volta</Btn>
        <Btn ghost onClick={reset}>Zerar</Btn>
      </Row>
      <Out>{laps.length ? laps.map((l, i) => `Volta ${i + 1}: ${clock(l)}`).join('\n') : 'Nenhuma volta registrada'}</Out>
    </div>
  )
}

interface Task { t: string; d: boolean }
const KEY = 'nt-tasks'
export function TodoList() {
  const toast = useToast()
  const [L, setL] = useState<Task[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
  })
  const [v, setV] = useState('')
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(L)) } catch { /* armazenamento indisponível */ } }, [L])
  const add = () => {
    if (!v.trim()) return toast('Digite uma tarefa', true)
    setL([...L, { t: v.trim(), d: false }]); setV(''); toast('Tarefa adicionada')
  }
  return (
    <div className="grid gap-3">
      <Row>
        <input aria-label="Nova tarefa" className={inp + ' flex-1'} placeholder="Nova tarefa…" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Btn onClick={add}>Adicionar</Btn>
      </Row>
      <ul>
        {L.length === 0 && <li className="py-1 text-sm text-mt">Nenhuma tarefa ainda.</li>}
        {L.map((t, i) => (
          <li key={i} className="flex items-center gap-2 border-b border-bd py-1.5">
            <input type="checkbox" aria-label={`Concluir ${t.t}`} checked={t.d} onChange={() => setL(L.map((x, j) => (j === i ? { ...x, d: !x.d } : x)))} />
            <span className={`flex-1 ${t.d ? 'text-mt line-through' : ''}`}>{t.t}</span>
            <Btn ghost aria-label={`Remover ${t.t}`} onClick={() => setL(L.filter((_, j) => j !== i))}>×</Btn>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Calculator() {
  const toast = useToast()
  const [e, setE] = useState('')
  const [out, setOut] = useState('0')
  const calc = () => {
    try { setOut(fmt(evaluate(e))); toast('Calculado!') } catch { toast('Expressão inválida', true) }
  }
  return (
    <div className="grid gap-3">
      <input aria-label="Expressão" className={inp} placeholder="Ex.: (12+8)*3/4" inputMode="decimal" value={e} onChange={(x) => setE(x.target.value)} onKeyDown={(x) => x.key === 'Enter' && calc()} />
      <div className="grid grid-cols-4 gap-2">
        {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '(', ')', '+'].map((k) => (
          <Btn ghost key={k} onClick={() => setE(e + k)}>{k}</Btn>
        ))}
      </div>
      <Row><Btn onClick={calc}>Calcular =</Btn><Btn ghost onClick={() => { setE(''); setOut('0') }}>Limpar</Btn><CopyButton get={() => out} /></Row>
      <Out big>{out}</Out>
    </div>
  )
}
