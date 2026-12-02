import test from 'node:test'
import assert from 'node:assert/strict'
import { countText, countLines, titleCase, sentenceCase, cleanSpaces, joinLines, lorem, summarize } from './text.ts'
import { evaluate, pctOf, pctRepresents, pctChange, interest } from './math.ts'
import { convertUnit } from './units.ts'
import { generatePassword, SETS } from './password.ts'
import { parseRates, convertCurrency } from './currency.ts'
import { fmt } from './format.ts'

test('contagem de texto', () => {
  const c = countText('olá mundo bonito. tudo bem?')
  assert.equal(c.words, 5); assert.equal(c.sentences, 2); assert.equal(countText('').words, 0)
  assert.deepEqual(countLines('a\n\nb'), { total: 3, filled: 2, empty: 1 })
})
test('transformações', () => {
  assert.equal(titleCase('olá MUNDO'), 'Olá Mundo')
  assert.equal(sentenceCase('olá. tudo bem? sim'), 'Olá. Tudo bem? Sim')
  assert.equal(cleanSpaces('a   b \n\n\n\n c'), 'a b\n\nc')
  assert.equal(joinLines('a\n\n b'), 'a b')
  assert.equal(lorem(3).split('\n\n').length, 3)
})
test('resumidor', () => {
  const t = 'A inteligência artificial muda o trabalho das pessoas todos os dias. Muitas empresas usam inteligência artificial para atender clientes. O clima ontem estava bastante agradável na cidade. A inteligência artificial também ajuda estudantes a aprender mais rápido.'
  const s = summarize(t, 2)!
  assert.ok(s.length < t.length && s.includes('inteligência'))
  assert.equal(summarize('curto.', 2), null)
})
test('calculadora segura', () => {
  assert.equal(evaluate('(12+8)*3/4'), 15)
  assert.equal(evaluate('2+3*4'), 14)
  assert.equal(evaluate('-3+5'), 2)
  assert.equal(evaluate('1,5*2'), 3)
  for (const bad of ['5/0', '2+', '(1+2', 'alert(1)', '', '1+*2']) assert.throws(() => evaluate(bad), bad)
})
test('porcentagem e juros', () => {
  assert.equal(pctOf(10, 200), 20); assert.equal(pctRepresents(50, 200), 25); assert.equal(pctChange(50, 75), 50)
  const c = interest(1000, 1, 12, 0, 'compound'); assert.equal(fmt(c.total), '1.126,825'); assert.equal(Math.round(c.total * 100), 112683)
  assert.equal(interest(1000, 1, 12, 0, 'simple').total, 1120)
  const d = interest(0, 1, 3, 100, 'compound'); assert.ok(Math.abs(d.total - (100 * 1.01 ** 2 + 100 * 1.01 + 100)) < 1e-9)
  const e = interest(0, 1, 3, 100, 'simple'); assert.ok(Math.abs(e.total - (300 + 100 * 0.01 * 3)) < 1e-9)
})
test('unidades', () => {
  assert.equal(convertUnit('Comprimento', 'km', 'm', 1), 1000)
  assert.ok(Math.abs(convertUnit('Temperatura', '°C', '°F', 1) - 33.8) < 1e-9)
  assert.equal(convertUnit('Temperatura', 'K', '°C', 273.15), 0)
})
test('senha', () => {
  const all = Object.values(SETS).join('')
  const p = generatePassword(16, all); assert.equal(p.length, 16)
  assert.ok([...p].every((ch) => all.includes(ch)))
  assert.equal(generatePassword(4, '01').length, 8)
  assert.ok([...generatePassword(64, SETS['0'])].every((ch) => '0123456789'.includes(ch)))
  assert.throws(() => generatePassword(10, ''))
})
test('moedas', () => {
  const r = parseRates({ result: 'success', rates: { USD: 0.2, EUR: 0.18, GBP: 0.15 }, time_last_update_utc: 'x' })!
  assert.ok(Math.abs(r.brlPer.USD - 5) < 1e-9)
  assert.equal(parseRates({ result: 'error' }), null); assert.equal(parseRates({ result: 'success', rates: { USD: 0.2 } }), null)
  assert.equal(convertCurrency(100, 1, 5), 20)
})
