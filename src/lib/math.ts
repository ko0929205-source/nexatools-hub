/** Avaliador seguro (sem eval): + - * / parênteses e sinais unários. Lança Error se inválido. */
export function evaluate(src: string): number {
  const s = src.replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '')
  if (!s || !/^[0-9+\-*/.()]+$/.test(s)) throw new Error('Expressão inválida')
  let i = 0
  const bad = () => new Error('Expressão inválida')
  const expr = (): number => {
    let v = term()
    while (s[i] === '+' || s[i] === '-') { const o = s[i++]; const r = term(); v = o === '+' ? v + r : v - r }
    return v
  }
  const term = (): number => {
    let v = factor()
    while (s[i] === '*' || s[i] === '/') { const o = s[i++]; const r = factor(); v = o === '*' ? v * r : v / r }
    return v
  }
  const factor = (): number => {
    if (s[i] === '-') { i++; return -factor() }
    if (s[i] === '+') { i++; return factor() }
    if (s[i] === '(') { i++; const v = expr(); if (s[i] !== ')') throw bad(); i++; return v }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i))
    if (!m) throw bad()
    i += m[0].length
    return parseFloat(m[0])
  }
  const r = expr()
  if (i !== s.length || !Number.isFinite(r)) throw bad()
  return r
}

export const pctOf = (x: number, y: number) => (x / 100) * y
export const pctRepresents = (x: number, y: number) => (x / y) * 100
export const pctChange = (from: number, to: number) => ((to - from) / from) * 100

export interface InterestResult { invested: number; interest: number; total: number }
export function interest(capital: number, monthlyRatePct: number, months: number, deposit = 0, kind: 'compound' | 'simple' = 'compound'): InterestResult {
  const i = monthlyRatePct / 100
  const n = Math.floor(months)
  let total: number
  if (kind === 'compound') {
    total = capital * Math.pow(1 + i, n)
    for (let k = 1; k <= n; k++) total += deposit * Math.pow(1 + i, n - k)
  } else {
    total = capital * (1 + i * n) + deposit * n + (deposit * i * n * (n - 1)) / 2
  }
  const invested = capital + deposit * n
  return { invested, interest: total - invested, total }
}
