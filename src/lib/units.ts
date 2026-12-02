export const UNITS: Record<string, Record<string, number>> = {
  Comprimento: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, in: 0.0254 },
  Massa: { kg: 1, g: 0.001, mg: 1e-6, lb: 0.45359237, oz: 0.0283495 },
  Volume: { L: 1, mL: 0.001, 'm³': 1000, gal: 3.78541, xíc: 0.24 },
  Temperatura: { '°C': 1, '°F': 1, K: 1 },
}
export function convertUnit(cat: string, from: string, to: string, x: number): number {
  if (cat === 'Temperatura') {
    const c = from === '°C' ? x : from === '°F' ? ((x - 32) * 5) / 9 : x - 273.15
    return to === '°C' ? c : to === '°F' ? (c * 9) / 5 + 32 : c + 273.15
  }
  return (x * UNITS[cat][from]) / UNITS[cat][to]
}
