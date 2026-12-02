export const fmt = (n: number): string =>
  Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) : '—'
export const brl = (n: number): string => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const parseNum = (v: string): number => parseFloat(v.replace(',', '.'))
