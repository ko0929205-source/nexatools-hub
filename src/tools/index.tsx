import { lazy, type ComponentType } from 'react'

const P = (n: 'WordCounter' | 'PasswordGenerator' | 'Stopwatch' | 'TodoList' | 'Calculator') =>
  lazy(() => import('./productivity').then((m) => ({ default: m[n] })))
const T = (n: 'CaseConverter' | 'SpaceRemover' | 'LineCounter' | 'TextGenerator' | 'Summarizer') =>
  lazy(() => import('./text').then((m) => ({ default: m[n] })))
const U = (n: 'UnitConverter' | 'CurrencyConverter' | 'PercentCalc' | 'InterestCalc' | 'QrGenerator') =>
  lazy(() => import('./utilities').then((m) => ({ default: m[n] })))
const PricingCalculator = lazy(() =>
  import('./pricing').then((m) => ({ default: m.PricingCalculator })),
)
/** id da ferramenta (src/data/tools.json) -> componente. Para adicionar uma ferramenta: JSON + componente + esta linha. */
export const registry: Record<string, ComponentType> = {
  'contador-palavras': P('WordCounter'),
  'gerador-senhas': P('PasswordGenerator'),
  cronometro: P('Stopwatch'),
  'lista-tarefas': P('TodoList'),
  calculadora: P('Calculator'),
  'maiusculas-minusculas': T('CaseConverter'),
  'remover-espacos': T('SpaceRemover'),
  'contador-linhas': T('LineCounter'),
  'gerador-textos': T('TextGenerator'),
  'resumidor-textos': T('Summarizer'),
  'conversor-unidades': U('UnitConverter'),
  'conversor-moedas': U('CurrencyConverter'),
  'calculadora-porcentagem': U('PercentCalc'),
  'calculadora-juros': U('InterestCalc'),
  'gerador-qrcode': U('QrGenerator'),
  'calculadora-preco-venda': PricingCalculator,
}
