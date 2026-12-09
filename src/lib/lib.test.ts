import test from 'node:test'
import assert from 'node:assert/strict'
import { countText, countLines, titleCase, sentenceCase, cleanSpaces, joinLines, lorem, summarize } from './text.ts'
import { evaluate, pctOf, pctRepresents, pctChange, interest } from './math.ts'
import { convertUnit } from './units.ts'
import { generatePassword, SETS } from './password.ts'
import { parseRates, convertCurrency } from './currency.ts'
import { fmt, parseNum, parseInteger, parseOptional, allFinite } from './format.ts'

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
test('parseNum: formatos válidos (padrão brasileiro)', () => {
  const ok: [string, number][] = [
    ['1000', 1000], ['1.000', 1000], ['1.000,50', 1000.5], ['1.234.567,89', 1234567.89],
    ['10,50', 10.5], ['10.50', 10.5], ['0,5', 0.5], [',5', 0.5], ['.5', 0.5],
    ['0.001', 0.001], ['5.4321', 5.4321], ['-3,2', -3.2], ['+7', 7], ['  42  ', 42], ['100.000', 100000],
  ]
  for (const [txt, val] of ok) assert.equal(parseNum(txt), val, txt)
})
test('parseNum: entradas inválidas viram NaN', () => {
  const bad = ['', ' ', 'abc', '12abc', '1e3', '1,5,3', '1.000.5', '1,000.50', '1 000', '5.', '5,', '--1', '1.2.3', '0x10', 'R$ 10', '10%']
  for (const t of bad) assert.ok(Number.isNaN(parseNum(t)), t)
})
test('parseNum: o bug antigo não volta', () => {
  assert.notEqual(parseNum('1.000,50'), 1)
  assert.notEqual(parseNum('1.000'), 1)
})
test('parseNum: milhar desligado (taxas e cotações)', () => {
  assert.equal(parseNum('1.000', { milhar: false }), 1)
  assert.equal(parseNum('5.250', { milhar: false }), 5.25)
  assert.equal(parseNum('5,25', { milhar: false }), 5.25)
  assert.ok(Number.isNaN(parseNum('1.000,50', { milhar: false })))
})
test('parseInteger', () => {
  assert.equal(parseInteger('12'), 12)
  assert.equal(parseInteger('1.000'), 1000)
  for (const t of ['12,5', '12abc', '', '0,5']) {
    assert.ok(Number.isNaN(parseInteger(t)), t)
  }
})

test('parseNum: números extremamente grandes nunca viram Infinity', () => {
  const nove = (k: number) => '9'.repeat(k)
  assert.ok(Number.isNaN(parseNum(nove(400))))
  assert.ok(Number.isNaN(parseNum('-' + nove(400))))
  assert.ok(Number.isNaN(parseNum(nove(400) + ',5')))
  assert.ok(Number.isNaN(parseNum(nove(400) + '.5', { milhar: false })))
  assert.ok(Number.isNaN(parseNum('999' + '.999'.repeat(120))))
  assert.ok(Number.isNaN(parseNum('2' + '0'.repeat(308))))
  assert.ok(Number.isNaN(parseInteger(nove(400))))
  assert.equal(parseNum('17976931348623157' + '0'.repeat(292)), Number.MAX_VALUE)
  assert.equal(parseNum(nove(300)), Number(nove(300)))
  assert.ok(Number.isFinite(parseNum('-' + nove(300))))
})

test('parseOptional: campo opcional (aporte)', () => {
  assert.equal(parseOptional(''), 0)
  assert.equal(parseOptional('   '), 0)
  assert.equal(parseOptional('0'), 0)
  assert.equal(parseOptional('100'), 100)
  assert.equal(parseOptional('1.000,50'), 1000.5)
  for (const t of ['abc', '12abc', 'NaN', 'Infinity', '-Infinity', '1,000.50']) {
    assert.ok(Number.isNaN(parseOptional(t)), t)
  }
})

test('allFinite', () => {
  assert.equal(allFinite(1, 0, -5.5), true)
  assert.equal(allFinite(1, NaN), false)
  assert.equal(allFinite(Infinity), false)
  assert.equal(allFinite(-Infinity, 1), false)
})

test('cotação digitada: o ponto nunca é milhar', () => {
  const R = (s: string) => parseNum(s, { milhar: false })
  assert.equal(R('5.250'), 5.25)
  assert.equal(R('5,25'), 5.25)
  assert.equal(R('5.2431'), 5.2431)
  assert.equal(R((5.25).toFixed(4)), 5.25)
  for (const t of ['1.234,56', 'abc', '', 'Infinity']) {
    assert.ok(Number.isNaN(R(t)), t)
  }
})

test('meses: só inteiro positivo', () => {
  assert.equal(parseInteger('12'), 12)
  assert.equal(parseInteger('1.000'), 1000)
  assert.equal(parseInteger(' 24 '), 24)
  for (const t of ['12,5', '12abc', '1e3', '', 'Infinity']) {
    assert.ok(Number.isNaN(parseInteger(t)), t)
  }
  for (const t of ['0', '-3', 'abc']) {
    assert.ok(!(parseInteger(t) > 0), t)
  }
})

test('resultados não finitos são detectados antes de exibir', () => {
  const j = interest(1e300, 100, 1200, 0, 'compound')
  assert.equal(allFinite(j.invested, j.interest, j.total), false)
  const ok = interest(1000, 1, 12, 0, 'compound')
  assert.equal(allFinite(ok.invested, ok.interest, ok.total), true)
  assert.equal(allFinite(convertCurrency(1e308, 1e10, 1)), false)
  assert.equal(allFinite(convertCurrency(100, 1, 5)), true)
  assert.equal(allFinite(convertUnit('Massa', 'kg', 'mg', 1e308)), false)
  assert.equal(allFinite(convertUnit('Comprimento', 'km', 'm', 1)), true)
  assert.equal(fmt(pctOf(1e300, 1e300)), '—')
  assert.equal(fmt(pctRepresents(5, 0)), '—')
  assert.equal(fmt(pctChange(0, 5)), '—')
})

