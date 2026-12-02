export function countText(v: string) {
  const words = v.trim() ? v.trim().split(/\s+/).length : 0
  return {
    words,
    chars: v.length,
    noSpaces: v.replace(/\s/g, '').length,
    sentences: v.split(/[.!?]+/).filter((x) => x.trim()).length,
    minutes: Math.max(words ? 1 : 0, Math.ceil(words / 200)),
  }
}
export function countLines(v: string) {
  const L = v ? v.split('\n') : []
  const filled = L.filter((x) => x.trim()).length
  return { total: L.length, filled, empty: L.length - filled }
}
export const upper = (v: string) => v.toUpperCase()
export const lower = (v: string) => v.toLowerCase()
export const titleCase = (v: string) => v.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase())
export const sentenceCase = (v: string) =>
  v.toLowerCase().replace(/(^\s*|[.!?]\s+)(\S)/g, (_m, a: string, b: string) => a + b.toUpperCase())
export const cleanSpaces = (v: string) =>
  v.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
export const joinLines = (v: string) => v.replace(/\s+/g, ' ').trim()

const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur'.split(' ')
export function lorem(paragraphs: number, rnd: () => number = Math.random): string {
  const k = Math.min(20, Math.max(1, Math.floor(paragraphs) || 1))
  const pick = () => LOREM[Math.floor(rnd() * LOREM.length)]
  return Array.from({ length: k }, () =>
    Array.from({ length: 4 + Math.floor(rnd() * 4) }, () => {
      const x = Array.from({ length: 6 + Math.floor(rnd() * 9) }, pick).join(' ')
      return x[0].toUpperCase() + x.slice(1) + '.'
    }).join(' '),
  ).join('\n\n')
}

const STOP = new Set('de a o que e do da em um para é com não uma os no se na por mais as dos como mas foi ao ele das tem à seu sua ou ser quando muito há nos já está eu também só pelo pela até isso ela entre era depois sem mesmo aos ter seus quem nas me esse eles estão você essa num nem suas meu às minha têm numa pelos elas havia seja qual será nós'.split(' '))
const WORD = /[a-zà-ú]{3,}/g
/** Resumo extrativo (sem IA). Retorna null se houver menos de 2 frases. */
export function summarize(text: string, n: number): string | null {
  const v = text.trim()
  const S = (v.match(/[^.!?\n]+[.!?]*/g) ?? []).map((s) => s.trim()).filter((s) => s.length > 20)
  if (S.length < 2) return null
  const f: Record<string, number> = {}
  for (const w of v.toLowerCase().match(WORD) ?? []) if (!STOP.has(w)) f[w] = (f[w] ?? 0) + 1
  const scored = S.map((s, i) => ({
    s, i,
    p: (s.toLowerCase().match(WORD) ?? []).reduce((a, w) => a + (f[w] ?? 0), 0) / Math.sqrt(s.length),
  }))
  return scored.sort((a, b) => b.p - a.p).slice(0, Math.min(Math.max(1, n || 3), S.length))
    .sort((a, b) => a.i - b.i).map((x) => x.s).join(' ')
}
