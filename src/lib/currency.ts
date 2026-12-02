export type Cur = 'USD' | 'EUR' | 'GBP'
export interface Rates { brlPer: Record<Cur, number>; updated: string }
export const API_URL = 'https://open.er-api.com/v6/latest/BRL'
/** Valida a resposta da API e devolve quantos reais vale 1 unidade de cada moeda. */
export function parseRates(j: unknown): Rates | null {
  const o = j as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string } | null
  if (!o || o.result !== 'success' || !o.rates) return null
  const brlPer = {} as Record<Cur, number>
  for (const c of ['USD', 'EUR', 'GBP'] as Cur[]) {
    const r = o.rates[c]
    if (typeof r !== 'number' || !(r > 0)) return null
    brlPer[c] = 1 / r
  }
  return { brlPer, updated: o.time_last_update_utc ?? '' }
}
export async function fetchRates(signal?: AbortSignal): Promise<Rates> {
  const res = await fetch(API_URL, { signal })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const r = parseRates(await res.json())
  if (!r) throw new Error('Resposta inválida')
  return r
}
export const convertCurrency = (amount: number, fromBrl: number, toBrl: number) => (amount * fromBrl) / toBrl
