export const fmt = (n: number): string =>
  Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) : '—'
export const brl = (n: number): string => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const MILHAR = /^[-+]?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/ // 1.000 · 1.234.567,89
const VIRGULA = /^[-+]?(\d+|\d*,\d+)$/ // 1000 · 10,50 · ,5
const PONTO = /^[-+]?\d*\.\d+$/ // 10.50 · .5 · 0.001

/**
 * Converte o texto digitado em número, no padrão brasileiro. Devolve NaN se for inválido
 * ou se o resultado não for finito (Infinity / -Infinity).
 * - "1.000" e "1.234.567,89": ponto como milhar (grupos de 3 dígitos);
 * - "10,50": vírgula como decimal; "10.50": ponto decimal quando não forma milhar;
 * - com { milhar: false } o ponto nunca é milhar: "1.000" vale 1 (use em taxas e cotações).
 * Rejeita letras, símbolos, espaços internos, notação científica e formatos ambíguos como "1,000.50".
 */
export function parseNum(v: string, opts: { milhar?: boolean } = {}): number {
  const s = v.trim()
  let n = NaN
  if ((opts.milhar ?? true) && MILHAR.test(s)) n = Number(s.replace(/\./g, '').replace(',', '.'))
  else if (VIRGULA.test(s)) n = Number(s.replace(',', '.'))
  else if (PONTO.test(s)) n = Number(s)
  return Number.isFinite(n) ? n : NaN
}

/** Inteiro (ex.: número de meses). Devolve NaN se não for inteiro ou não for finito. */
export function parseInteger(v: string, opts: { milhar?: boolean } = {}): number {
  const n = parseNum(v, opts)
  return Number.isInteger(n) ? n : NaN
}
