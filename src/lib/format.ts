

export const fmt = (n: number): string =>
  Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) : '—'

export const brl = (n: number): string =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const MILHAR = /^[-+]?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/
const VIRGULA = /^[-+]?(\d+|\d*,\d+)$/
const PONTO = /^[-+]?\d*\.\d+$/

/**
 * Converte o texto digitado em número, no padrão brasileiro.
 * Devolve NaN se for inválido ou se o resultado não for finito.
 *
 * "1.000" e "1.234.567,89": ponto como milhar.
 * "10,50": vírgula como decimal.
 * "10.50": ponto como decimal quando não forma milhar.
 *
 * Com { milhar: false }, o ponto nunca é milhar.
 * Exemplo: "1.000" vale 1.
 *
 * Rejeita letras, símbolos, espaços internos, notação científica
 * e formatos ambíguos como "1,000.50".
 */
export function parseNum(
  v: string,
  opts: { milhar?: boolean } = {}
): number {
  const s = v.trim()
  let n = NaN

  if ((opts.milhar ?? true) && MILHAR.test(s)) {
    n = Number(s.replace(/\./g, '').replace(',', '.'))
  } else if (VIRGULA.test(s)) {
    n = Number(s.replace(',', '.'))
  } else if (PONTO.test(s)) {
    n = Number(s)
  }

  return Number.isFinite(n) ? n : NaN
}

/** Inteiro (ex.: número de meses). Devolve NaN se não for inteiro ou finito. */
export function parseInteger(
  v: string,
  opts: { milhar?: boolean } = {}
): number {
  const n = parseNum(v, opts)
  return Number.isInteger(n) ? n : NaN
}
/** Campo opcional (ex.: aporte): vazio vale 0; texto inválido devolve NaN. */
export function parseOptional(
  v: string,
  opts: { milhar?: boolean } = {}
): number {
  return v.trim() === '' ? 0 : parseNum(v, opts)
}

/** true se todos os valores forem números finitos (sem NaN nem Infinity). */
export const allFinite = (...nums: number[]): boolean =>
  nums.every((n) => Number.isFinite(n))
