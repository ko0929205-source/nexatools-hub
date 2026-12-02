export const SETS = {
  a: 'abcdefghijklmnopqrstuvwxyz',
  A: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  '0': '0123456789',
  s: '!@#$%^&*()-_=+[]{};:,.?',
} as const
/** Senha aleatória com crypto.getRandomValues e amostragem sem viés. */
export function generatePassword(length: number, charset: string): string {
  if (!charset) throw new Error('Charset vazio')
  const n = Math.min(64, Math.max(8, Math.floor(length)))
  const max = Math.floor(0x100000000 / charset.length) * charset.length
  let out = ''
  while (out.length < n) {
    const a = new Uint32Array(n)
    crypto.getRandomValues(a)
    for (const x of a) if (x < max && out.length < n) out += charset[x % charset.length]
  }
  return out
}
