/**
 * Calculadora de Preço de Venda: lógica de cálculo (pura, sem React nem Supabase).
 *
 * Regras:
 * - Todo o cálculo usa centavos inteiros. Percentuais viram milésimos de ponto
 *   percentual (até 3 casas decimais) e são tratados como inteiros.
 * - Cada taxa é arredondada individualmente, meio para cima, em centavos.
 * - lucro = preço − (taxas arredondadas) − (custos em reais), então o
 *   detalhamento sempre fecha exatamente.
 * - Preço mínimo e recomendado vêm de uma busca exata em centavos, que devolve
 *   o menor preço que de fato atinge a meta depois de todos os arredondamentos.
 * - Impostos e taxas são valores informados pelo usuário. Nada aqui é estimativa
 *   oficial de tributos.
 */

export const PRICING_CALC_VERSION = 1

/** Limite de cada campo informado, em reais. */
export const MAX_FIELD_REAIS = 1_000_000
/** Limite do preço calculado ou digitado, em reais. */
export const MAX_PRICE_REAIS = 100_000_000
export const MAX_FIELD_CENTS = MAX_FIELD_REAIS * 100
export const MAX_PRICE_CENTS = MAX_PRICE_REAIS * 100
/** Máximo de cenários comparados ao mesmo tempo. */
export const MAX_COMPARE_SCENARIOS = 6

const MONEY_DECIMALS = 2
const PCT_DECIMALS = 3
/** 100% em milésimos de ponto percentual. */
const FULL_MILLI = 100_000

export type PricingTarget =
  | { mode: 'margin'; value: number } // margem líquida desejada, em % (0 a < 100)
  | { mode: 'profit'; value: number } // lucro líquido desejado, em R$

export interface PricingInput {
  /** Custo do produto, em R$. */
  cost: number
  /** Embalagem e outros custos, em R$. */
  packaging: number
  /** Frete pago pelo vendedor, em R$. */
  shipping: number
  /** Taxa fixa por venda, em R$. */
  fixedFee: number
  /** Taxa da plataforma, em % do preço. */
  platformPct: number
  /** Taxa de pagamento, em % do preço. */
  paymentPct: number
  /** Comissão, em % do preço. */
  commissionPct: number
  /** Impostos (alíquota informada pelo usuário), em % do preço. */
  taxPct: number
  target: PricingTarget
}

export type PricingErrorCode =
  | 'invalid_number'
  | 'negative_value'
  | 'value_too_large'
  | 'too_many_decimals'
  | 'pct_out_of_range'
  | 'pct_precision'
  | 'pct_sum_too_high'
  | 'target_invalid'
  | 'target_impossible'
  | 'price_too_large'
  | 'search_failed'
  | 'too_many_scenarios'

export interface PricingFailure {
  ok: false
  error: PricingErrorCode
}

export interface PricingBreakdown {
  priceCents: number
  platformFeeCents: number
  paymentFeeCents: number
  commissionCents: number
  taxCents: number
  /** Soma das quatro taxas percentuais já arredondadas. */
  feesCents: number
  productCostCents: number
  packagingCents: number
  shippingCents: number
  fixedFeeCents: number
  /** Soma dos custos em reais (produto, embalagem, frete e taxa fixa). */
  costsCents: number
  /** Lucro líquido: pode ser negativo (prejuízo). */
  profitCents: number
  /** Margem líquida em %, ou null quando o preço é zero. */
  marginPct: number | null
  /** Markup sobre o custo do produto, em %, ou null quando o custo é zero. */
  markupPct: number | null
}

export interface PricePoint {
  priceCents: number
  breakdown: PricingBreakdown
}

export type BreakdownResult =
  | { ok: true; breakdown: PricingBreakdown }
  | PricingFailure

export type PriceSearchResult =
  | { ok: true; priceCents: number }
  | PricingFailure

export type CalculateResult =
  | {
      ok: true
      calcVersion: number
      minPrice: PricePoint
      recommendedPrice: PricePoint
    }
  | PricingFailure

export type EvaluateResult =
  | {
      ok: true
      breakdown: PricingBreakdown
      /** true quando o lucro é negativo. */
      loss: boolean
      /** true quando este preço atinge a meta definida. */
      meetsTarget: boolean
    }
  | PricingFailure

export interface ScenarioItem {
  name: string
  input: PricingInput
  /** Preço (em R$) a testar neste cenário. Opcional. */
  priceReais?: number
}

export interface ScenarioRow {
  name: string
  pricing: CalculateResult
  atPrice: EvaluateResult | null
}

export type CompareResult =
  | { ok: true; rows: ScenarioRow[] }
  | PricingFailure

type NormalizedTarget =
  | { mode: 'margin'; marginMilli: number }
  | { mode: 'profit'; profitCents: number }

interface Normalized {
  productCostCents: number
  packagingCents: number
  shippingCents: number
  fixedFeeCents: number
  costsCents: number
  platformMilli: number
  paymentMilli: number
  commissionMilli: number
  taxMilli: number
  totalMilli: number
  target: NormalizedTarget
}

const isNum = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v)

/** true se o número tem no máximo `decimals` casas decimais (tolerando erro de ponto flutuante). */
function hasAtMostDecimals(x: number, decimals: number): boolean {
  const scaled = x * 10 ** decimals
  const tolerance = Math.max(1e-6, Math.abs(scaled) * 1e-15)
  return Math.abs(scaled - Math.round(scaled)) <= tolerance
}

const toCents = (reais: number): number => Math.round(reais * 100) + 0
const toMilli = (pct: number): number => Math.round(pct * 1000) + 0

export const centsToReais = (cents: number): number => cents / 100

function validateMoney(v: unknown, max: number): PricingErrorCode | null {
  if (!isNum(v)) return 'invalid_number'
  if (v < 0) return 'negative_value'
  if (v > max) return 'value_too_large'
  if (!hasAtMostDecimals(v, MONEY_DECIMALS)) return 'too_many_decimals'
  return null
}

function validatePct(v: unknown): PricingErrorCode | null {
  if (!isNum(v)) return 'invalid_number'
  if (v < 0 || v > 100) return 'pct_out_of_range'
  if (!hasAtMostDecimals(v, PCT_DECIMALS)) return 'pct_precision'
  return null
}

/**
 * Valida os dados de entrada. Devolve o código do primeiro erro encontrado
 * ou null quando tudo está válido.
 */
export function validatePricingInput(input: PricingInput): PricingErrorCode | null {
  if (!input || typeof input !== 'object') return 'invalid_number'

  const moneyFields = [input.cost, input.packaging, input.shipping, input.fixedFee]
  for (const v of moneyFields) {
    const err = validateMoney(v, MAX_FIELD_REAIS)
    if (err) return err
  }

  const pctFields = [
    input.platformPct,
    input.paymentPct,
    input.commissionPct,
    input.taxPct,
  ]
  for (const v of pctFields) {
    const err = validatePct(v)
    if (err) return err
  }

  const totalMilli = pctFields.reduce((sum, v) => sum + toMilli(v), 0)
  if (totalMilli >= FULL_MILLI) return 'pct_sum_too_high'

  const target = input.target as PricingTarget | undefined
  if (!target || typeof target !== 'object') return 'target_invalid'

  if (target.mode === 'profit') {
    return validateMoney(target.value, MAX_FIELD_REAIS)
  }

  if (target.mode === 'margin') {
    const v = target.value
    if (!isNum(v)) return 'invalid_number'
    if (v < 0) return 'negative_value'
    if (v >= 100) return 'target_impossible'
    if (!hasAtMostDecimals(v, PCT_DECIMALS)) return 'pct_precision'
    if (totalMilli + toMilli(v) >= FULL_MILLI) return 'target_impossible'
    return null
  }

  return 'target_invalid'
}

/** Pressupõe entrada já validada. */
function normalize(input: PricingInput): Normalized {
  const productCostCents = toCents(input.cost)
  const packagingCents = toCents(input.packaging)
  const shippingCents = toCents(input.shipping)
  const fixedFeeCents = toCents(input.fixedFee)
  const platformMilli = toMilli(input.platformPct)
  const paymentMilli = toMilli(input.paymentPct)
  const commissionMilli = toMilli(input.commissionPct)
  const taxMilli = toMilli(input.taxPct)

  const target: NormalizedTarget =
    input.target.mode === 'margin'
      ? { mode: 'margin', marginMilli: toMilli(input.target.value) }
      : { mode: 'profit', profitCents: toCents(input.target.value) }

  return {
    productCostCents,
    packagingCents,
    shippingCents,
    fixedFeeCents,
    costsCents: productCostCents + packagingCents + shippingCents + fixedFeeCents,
    platformMilli,
    paymentMilli,
    commissionMilli,
    taxMilli,
    totalMilli: platformMilli + paymentMilli + commissionMilli + taxMilli,
    target,
  }
}

/**
 * Taxa em centavos: preço × percentual, arredondada meio para cima.
 * Só usa inteiros (preço ≤ 1e10 centavos e percentual ≤ 1e5 milésimos: o
 * produto fica abaixo de 2^53).
 */
function feeCents(priceCents: number, pctMilli: number): number {
  const n = priceCents * pctMilli + FULL_MILLI / 2
  let q = Math.floor(n / FULL_MILLI)
  const r = n - q * FULL_MILLI
  if (r < 0) q -= 1
  else if (r >= FULL_MILLI) q += 1
  return q
}

function computeBreakdown(priceCents: number, n: Normalized): PricingBreakdown {
  const platformFeeCents = feeCents(priceCents, n.platformMilli)
  const paymentFeeCents = feeCents(priceCents, n.paymentMilli)
  const commissionCents = feeCents(priceCents, n.commissionMilli)
  const taxCents = feeCents(priceCents, n.taxMilli)
  const feesCents = platformFeeCents + paymentFeeCents + commissionCents + taxCents
  const profitCents = priceCents - feesCents - n.costsCents

  return {
    priceCents,
    platformFeeCents,
    paymentFeeCents,
    commissionCents,
    taxCents,
    feesCents,
    productCostCents: n.productCostCents,
    packagingCents: n.packagingCents,
    shippingCents: n.shippingCents,
    fixedFeeCents: n.fixedFeeCents,
    costsCents: n.costsCents,
    profitCents,
    marginPct: priceCents > 0 ? (profitCents / priceCents) * 100 : null,
    markupPct:
      n.productCostCents > 0
        ? ((priceCents - n.productCostCents) / n.productCostCents) * 100
        : null,
  }
}

/** Verifica a meta só com inteiros, depois de todos os arredondamentos. */
function meetsTarget(profitCents: number, priceCents: number, target: NormalizedTarget): boolean {
  return target.mode === 'margin'
    ? profitCents * FULL_MILLI >= target.marginMilli * priceCents
    : profitCents >= target.profitCents
}

/**
 * Busca exata, em centavos, do menor preço (≥ R$ 0,01) que atinge a meta.
 *
 * Cada taxa arredondada erra no máximo meio centavo. Com `k` taxas ativas,
 * o menor preço possível nunca fica abaixo de `lower` e o preço `upper`
 * sempre atinge a meta. A função varre de `lower` até `upper` e devolve o
 * primeiro preço que cumpre a meta com todos os arredondamentos.
 */
function searchPrice(n: Normalized, target: NormalizedTarget): PriceSearchResult {
  const active = [n.platformMilli, n.paymentMilli, n.commissionMilli, n.taxMilli]
    .filter((m) => m > 0).length
  const slack = active / 2 // erro máximo total de arredondamento, em centavos
  const p = n.totalMilli / FULL_MILLI

  const rate =
    target.mode === 'margin' ? 1 - p - target.marginMilli / FULL_MILLI : 1 - p
  const extra = target.mode === 'margin' ? 0 : target.profitCents

  const lowerFloat = (n.costsCents + extra - slack) / rate
  const upperFloat = (n.costsCents + extra + slack) / rate

  if (!Number.isFinite(lowerFloat) || !Number.isFinite(upperFloat)) {
    return { ok: false, error: 'price_too_large' }
  }
  if (lowerFloat - 3 > MAX_PRICE_CENTS) return { ok: false, error: 'price_too_large' }

  const start = Math.max(1, Math.floor(lowerFloat) - 3)
  const end = Math.min(MAX_PRICE_CENTS, Math.ceil(upperFloat) + 3)

  for (let price = start; price <= end; price++) {
    const profit = price - feesAt(price, n) - n.costsCents
    if (meetsTarget(profit, price, target)) return { ok: true, priceCents: price }
  }

  return {
    ok: false,
    error: Math.ceil(upperFloat) + 3 > MAX_PRICE_CENTS ? 'price_too_large' : 'search_failed',
  }
}

function feesAt(priceCents: number, n: Normalized): number {
  return (
    feeCents(priceCents, n.platformMilli) +
    feeCents(priceCents, n.paymentMilli) +
    feeCents(priceCents, n.commissionMilli) +
    feeCents(priceCents, n.taxMilli)
  )
}

/** Detalhamento financeiro de um preço (em centavos). */
export function breakdownAt(input: PricingInput, priceCents: number): BreakdownResult {
  const invalid = validatePricingInput(input)
  if (invalid) return { ok: false, error: invalid }
  if (!Number.isSafeInteger(priceCents) || priceCents < 0) {
    return { ok: false, error: 'invalid_number' }
  }
  if (priceCents > MAX_PRICE_CENTS) return { ok: false, error: 'price_too_large' }
  return { ok: true, breakdown: computeBreakdown(priceCents, normalize(input)) }
}

/** Menor preço sem prejuízo (lucro ≥ R$ 0,00), com mínimo de R$ 0,01. */
export function findMinPrice(input: PricingInput): PriceSearchResult {
  const invalid = validatePricingInput(input)
  if (invalid) return { ok: false, error: invalid }
  return searchPrice(normalize(input), { mode: 'profit', profitCents: 0 })
}

/** Menor preço que atinge a meta (margem ou lucro) depois de todos os arredondamentos. */
export function findRecommendedPrice(input: PricingInput): PriceSearchResult {
  const invalid = validatePricingInput(input)
  if (invalid) return { ok: false, error: invalid }
  const n = normalize(input)
  return searchPrice(n, n.target)
}

/** Preço mínimo e recomendado, cada um com o seu detalhamento. */
export function calculatePricing(input: PricingInput): CalculateResult {
  const invalid = validatePricingInput(input)
  if (invalid) return { ok: false, error: invalid }

  const n = normalize(input)
  const min = searchPrice(n, { mode: 'profit', profitCents: 0 })
  if (!min.ok) return min
  const recommended = searchPrice(n, n.target)
  if (!recommended.ok) return recommended

  return {
    ok: true,
    calcVersion: PRICING_CALC_VERSION,
    minPrice: {
      priceCents: min.priceCents,
      breakdown: computeBreakdown(min.priceCents, n),
    },
    recommendedPrice: {
      priceCents: recommended.priceCents,
      breakdown: computeBreakdown(recommended.priceCents, n),
    },
  }
}

/** Resultado real de um preço digitado (em R$): lucro, margem, prejuízo e se atinge a meta. */
export function evaluateAtPrice(input: PricingInput, priceReais: number): EvaluateResult {
  const invalid = validatePricingInput(input)
  if (invalid) return { ok: false, error: invalid }

  const priceError = validateMoney(priceReais, MAX_PRICE_REAIS)
  if (priceError) {
    return {
      ok: false,
      error: priceError === 'value_too_large' ? 'price_too_large' : priceError,
    }
  }

  const n = normalize(input)
  const breakdown = computeBreakdown(toCents(priceReais), n)

  return {
    ok: true,
    breakdown,
    loss: breakdown.profitCents < 0,
    meetsTarget: meetsTarget(breakdown.profitCents, breakdown.priceCents, n.target),
  }
}

/** Calcula até 6 cenários lado a lado. Um cenário inválido não afeta os outros. */
export function compareScenarios(items: ScenarioItem[]): CompareResult {
  if (!Array.isArray(items) || items.length > MAX_COMPARE_SCENARIOS) {
    return { ok: false, error: 'too_many_scenarios' }
  }

  const rows: ScenarioRow[] = items.map((item) => ({
    name: item.name,
    pricing: calculatePricing(item.input),
    atPrice:
      item.priceReais === undefined
        ? null
        : evaluateAtPrice(item.input, item.priceReais),
  }))

  return { ok: true, rows }
}