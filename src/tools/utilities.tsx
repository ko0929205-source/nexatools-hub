import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Btn, CopyButton, Out, Row, inp, useToast } from '../ui'
import { UNITS, convertUnit } from '../lib/units'
import { allFinite, brl, fmt, parseInteger, parseNum, parseOptional } from '../lib/format'
import { convertCurrency, fetchRates, type Cur } from '../lib/currency'
import { interest, pctChange, pctOf, pctRepresents } from '../lib/math'

export function UnitConverter() {
  const [cat, setCat] = useState('Comprimento')
  const keys = Object.keys(UNITS[cat])
  const [from, setFrom] = useState(keys[0])
  const [to, setTo] = useState(keys[1])
  const [v, setV] = useState('1')
  const pick = (c: string) => { const k = Object.keys(UNITS[c]); setCat(c); setFrom(k[0]); setTo(k[1]) }
  const x = parseNum(v)
const conv = isNaN(x) ? NaN : convertUnit(cat, from, to, x)
const out = Number.isFinite(conv) ? `${fmt(conv)} ${to}` : '—'
  const sel = (val: string, set: (s: string) => void, label: string, list: string[]) => (
    <select aria-label={label} className={inp} value={val} onChange={(e) => set(e.target.value)}>{list.map((k) => <option key={k}>{k}</option>)}</select>
  )
  return (
    <div className="grid gap-3">
      {sel(cat, pick, 'Categoria', Object.keys(UNITS))}
      <div className="grid grid-cols-3 gap-2">
        <input aria-label="Valor" className={inp} inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} />
        {sel(from, setFrom, 'De', keys)}{sel(to, setTo, 'Para', keys)}
      </div>
      <Out big>{out}</Out><CopyButton get={() => out} />
    </div>
  )
}

const CURS = ['BRL', 'USD', 'EUR', 'GBP'] as const
export function CurrencyConverter() {
  const toast = useToast()
  const [rates, setRates] = useState<Record<Cur, string>>({ USD: '', EUR: '', GBP: '' })
  const [status, setStatus] = useState('Buscando cotações online…')
  const [v, setV] = useState('100')
  const [a, setA] = useState<string>('BRL')
  const [b, setB] = useState<string>('USD')
  const [out, setOut] = useState('')
  useEffect(() => {
    const ctl = new AbortController()
    fetchRates(ctl.signal)
      .then((r) => {
        setRates({ USD: r.brlPer.USD.toFixed(4), EUR: r.brlPer.EUR.toFixed(4), GBP: r.brlPer.GBP.toFixed(4) })
        setStatus('Cotações atualizadas automaticamente (open.er-api.com, gratuita, sem chave).')
      })
      .catch((e) => { if (!ctl.signal.aborted) setStatus('Cotação online indisponível: informe as cotações manualmente.') ; void e })
    return () => ctl.abort()
  }, [])
  const R = (m: string) => (m === 'BRL' ? 1 : parseNum(rates[m as Cur], { milhar: false }))
  const go = () => {
    const x = parseNum(v), ra = R(a), rb = R(b)
    if (isNaN(x) || !(ra > 0) || !(rb > 0)) return toast('Informe o valor e as cotações', true)
    const r = convertCurrency(x, ra, rb)
if (!allFinite(r)) return toast('Valor grande demais para converter', true)
setOut(`${fmt(r)} ${b}`); toast('Convertido!')
  }
  return (
    <div className="grid gap-3">
      <p className="text-sm text-mt" data-testid="rate-status">{status}</p>
      <p className="text-sm text-mt">Cotações em reais (editáveis):</p>
      <div className="grid grid-cols-3 gap-2">
        {(['USD', 'EUR', 'GBP'] as Cur[]).map((c) => (
          <input key={c} aria-label={`1 ${c} em BRL`} className={inp} inputMode="decimal" placeholder={`1 ${c} = ? BRL`} value={rates[c]} onChange={(e) => setRates({ ...rates, [c]: e.target.value })} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input aria-label="Valor" className={inp} inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} />
        <select aria-label="De" className={inp} value={a} onChange={(e) => setA(e.target.value)}>{CURS.map((c) => <option key={c}>{c}</option>)}</select>
        <select aria-label="Para" className={inp} value={b} onChange={(e) => setB(e.target.value)}>{CURS.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <Row><Btn onClick={go}>Converter</Btn><CopyButton get={() => out} /></Row>
      <Out big>{out}</Out>
    </div>
  )
}

function PctBlock({ label, p1, p2, fn }: { label: string; p1: string; p2: string; fn: (x: number, y: number) => string }) {
  const toast = useToast()
  const [x, setX] = useState('')
  const [y, setY] = useState('')
  const [out, setOut] = useState('')
  const go = () => {
    const a = parseNum(x), b = parseNum(y)
    if (isNaN(a) || isNaN(b)) return toast('Preencha os dois valores', true)
    const r = fn(a, b)
    if (r.includes('—')) return toast('Divisão por zero ou valor inválido', true)
    setOut(r); toast('Calculado!')
  }
  return (
    <section aria-label={label} className="grid gap-2 rounded-xl border border-bd p-3">
      <b>{label}</b>
      <Row>
        <input aria-label={p1} className={inp + ' flex-1'} inputMode="decimal" placeholder={p1} value={x} onChange={(e) => setX(e.target.value)} />
        <input aria-label={p2} className={inp + ' flex-1'} inputMode="decimal" placeholder={p2} value={y} onChange={(e) => setY(e.target.value)} />
        <Btn onClick={go}>Calcular</Btn>
      </Row>
      <Out>{out}</Out><CopyButton get={() => out} />
    </section>
  )
}
export const PercentCalc = () => (
  <div className="grid gap-3">
    <PctBlock label="Quanto é X% de Y?" p1="X (%)" p2="Y" fn={(x, y) => fmt(pctOf(x, y))} />
    <PctBlock label="X representa quantos % de Y?" p1="X" p2="Y" fn={(x, y) => fmt(pctRepresents(x, y)) + '%'} />
    <PctBlock label="Variação de X para Y" p1="Valor inicial" p2="Valor final" fn={(x, y) => fmt(pctChange(x, y)) + '%'} />
  </div>
)

export function InterestCalc() {
  const toast = useToast()
  const [c, setC] = useState('')
  const [t, setT] = useState('')
  const [m, setM] = useState('')
  const [ap, setAp] = useState('')
  const [kind, setKind] = useState<'compound' | 'simple'>('compound')
  const [out, setOut] = useState('')
  const go = () => {
    const C = parseNum(c), i = parseNum(t), n = parseInteger(m), A = parseOptional(ap)
if (isNaN(C) || isNaN(i)) return toast('Preencha capital e taxa', true)
if (!(n > 0)) return toast('Meses: informe um número inteiro maior que zero', true)
if (isNaN(A)) return toast('Aporte inválido: deixe em branco ou digite um número', true)
const r = interest(C, i, n, A, kind)
if (!allFinite(r.invested, r.interest, r.total)) return toast('Valores grandes demais para calcular', true)
    setOut(`Total investido: ${brl(r.invested)}\nJuros: ${brl(r.interest)}\nMontante final: ${brl(r.total)}`); toast('Simulação pronta!')
  }
  const f = (label: string, val: string, set: (s: string) => void) => (
    <input aria-label={label} className={inp} inputMode="decimal" placeholder={label} value={val} onChange={(e) => set(e.target.value)} />
  )
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-2">{f('Capital inicial (R$)', c, setC)}{f('Taxa ao mês (%)', t, setT)}</div>
      <div className="grid grid-cols-2 gap-2">{f('Meses', m, setM)}{f('Aporte mensal (R$, opcional)', ap, setAp)}</div>
      <select aria-label="Tipo de juros" className={inp} value={kind} onChange={(e) => setKind(e.target.value as 'compound' | 'simple')}>
        <option value="compound">Juros compostos</option><option value="simple">Juros simples</option>
      </select>
      <Row><Btn onClick={go}>Calcular</Btn><CopyButton get={() => out} /></Row>
      <Out>{out}</Out>
    </div>
  )
}

export function QrGenerator() {
  const toast = useToast()
  const [v, setV] = useState('')
  const [src, setSrc] = useState('')
  const go = async () => {
    if (!v.trim()) return toast('Digite um texto ou link', true)
    try { setSrc(await QRCode.toDataURL(v.trim(), { width: 256, margin: 2, errorCorrectionLevel: 'M' })); toast('QR Code gerado!') }
    catch { toast('Texto muito longo para um QR Code', true) }
  }
  return (
    <div className="grid gap-3">
      <input aria-label="Texto ou link" className={inp} placeholder="https://seusite.com ou qualquer texto" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
      <Btn onClick={go}>Gerar QR Code</Btn>
      {src && (
        <div className="grid justify-center gap-2 text-center">
          <img src={src} alt="QR Code gerado" width={256} height={256} className="rounded-xl bg-white p-2" />
          <a href={src} download="qrcode-nexatools.png" className="font-semibold text-ac underline">Baixar PNG</a>
        </div>
      )}
    </div>
  )
}
