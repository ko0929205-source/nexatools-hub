
import { useState } from 'react'
import { Btn, CopyButton, Out, Row, Stat, inp, useToast, NumHint } from '../ui'
import { brl, parseNum } from '../lib/format'
import {
  calculatePricing,
  evaluateAtPrice,
  type PricingInput,
  type PricingTarget,
  type PricingBreakdown,
} from '../lib/pricing'

const errorMessages: Record<string, string> = {
  invalid_number: 'Informe números válidos.',
  negative_value: 'Os valores não podem ser negativos.',
  value_too_large: 'Um dos valores ultrapassou o limite permitido.',
  too_many_decimals: 'Use no máximo duas casas decimais nos valores em reais.',
  pct_out_of_range: 'As taxas devem estar entre 0% e 100%.',
  pct_precision: 'As taxas aceitam até três casas decimais.',
  pct_sum_too_high: 'A soma das taxas deve ser menor que 100%.',
  target_invalid: 'A meta de lucro informada é inválida.',
  target_impossible: 'A meta escolhida é impossível com essas taxas.',
  price_too_large: 'O preço calculado ultrapassou o limite permitido.',
  search_failed: 'Não foi possível encontrar um preço válido.',
  too_many_scenarios: 'Quantidade de cenários inválida.',
}

const money = (value: string) => parseNum(value)

function Breakdown({ data }: { data: PricingBreakdown }) {
  const items = [
    ['Preço de venda', data.priceCents],
    ['Custo do produto', data.productCostCents],
    ['Embalagem', data.packagingCents],
    ['Frete', data.shippingCents],
    ['Taxa fixa', data.fixedFeeCents],
    ['Taxa da plataforma', data.platformFeeCents],
    ['Taxa de pagamento', data.paymentFeeCents],
    ['Comissão', data.commissionCents],
    ['Impostos informados', data.taxCents],
    ['Lucro líquido', data.profitCents],
  ] as const

  return (
    <div className="grid gap-2 rounded-xl border border-bd p-3">
      <b>Detalhamento do resultado</b>
      {items.map(([label, cents]) => (
        <div key={label} className="flex justify-between gap-3 border-b border-bd py-1 text-sm">
          <span>{label}</span>
          <b className="tabular-nums">{brl(cents / 100)}</b>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2 pt-2">
        <Stat
          label="Margem líquida"
          value={data.marginPct === null ? '—' : `${data.marginPct.toFixed(2).replace('.', ',')}%`}
        />
        <Stat
          label="Markup"
          value={data.markupPct === null ? '—' : `${data.markupPct.toFixed(2).replace('.', ',')}%`}
        />
      </div>
    </div>
  )
}

export function PricingCalculator() {
  const toast = useToast()

  const [cost, setCost] = useState('')
  const [packaging, setPackaging] = useState('')
  const [shipping, setShipping] = useState('')
  const [fixedFee, setFixedFee] = useState('')
  const [platformPct, setPlatformPct] = useState('')
  const [paymentPct, setPaymentPct] = useState('')
  const [commissionPct, setCommissionPct] = useState('')
  const [taxPct, setTaxPct] = useState('')
  const [targetMode, setTargetMode] = useState<'margin' | 'profit'>('margin')
  const [targetValue, setTargetValue] = useState('20')
  const [salePrice, setSalePrice] = useState('')
  const [result, setResult] = useState<ReturnType<typeof calculatePricing> | null>(null)
  const [simulation, setSimulation] = useState<ReturnType<typeof evaluateAtPrice> | null>(null)

  const makeInput = (): PricingInput | null => {
    const values = [
      cost, packaging || '0', shipping || '0', fixedFee || '0',
      platformPct || '0', paymentPct || '0', commissionPct || '0',
      taxPct || '0', targetValue,
    ].map(money)

    if (values.some((v) => !Number.isFinite(v))) {
      toast('Preencha os campos com números válidos.', true)
      return null
    }

    const target: PricingTarget = {
      mode: targetMode,
      value: values[8],
    }

    return {
      cost: values[0],
      packaging: values[1],
      shipping: values[2],
      fixedFee: values[3],
      platformPct: values[4],
      paymentPct: values[5],
      commissionPct: values[6],
      taxPct: values[7],
      target,
    }
  }

  const calculate = () => {
    const input = makeInput()
    if (!input) return

    const calculated = calculatePricing(input)
    if (!calculated.ok) {
      toast(errorMessages[calculated.error] || 'Não foi possível calcular.', true)
      setResult(null)
      return
    }

    setResult(calculated)
    setSimulation(null)
    toast('Preço de venda calculado!')
  }

  const simulate = () => {
    const input = makeInput()
    if (!input) return

    const price = money(salePrice)
    if (!Number.isFinite(price)) {
      toast('Informe o preço de venda para simular.', true)
      return
    }

    const evaluated = evaluateAtPrice(input, price)
    if (!evaluated.ok) {
      toast(errorMessages[evaluated.error] || 'Não foi possível simular.', true)
      setSimulation(null)
      return
    }

    setSimulation(evaluated)
    toast('Simulação concluída!')
  }

  const field = (
    label: string,
    value: string,
    set: (v: string) => void,
    placeholder = '0,00',
  ) => (
    <label className="grid gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <input
        aria-label={label}
        className={inp}
        inputMode="decimal"
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )

  const copyResult = result?.ok
    ? `Preço mínimo: ${brl(result.minPrice.priceCents / 100)}\nPreço recomendado: ${brl(result.recommendedPrice.priceCents / 100)}\nLucro líquido estimado: ${brl(result.recommendedPrice.breakdown.profitCents / 100)}`
    : ''

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <h3 className="font-semibold">1. Custos do produto</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {field('Custo do produto (R$)', cost, setCost)}
          {field('Embalagem e outros custos (R$)', packaging, setPackaging)}
          {field('Frete pago pelo vendedor (R$)', shipping, setShipping)}
          {field('Taxa fixa por venda (R$)', fixedFee, setFixedFee)}
        </div>
      </div>

      <div className="grid gap-2">
        <h3 className="font-semibold">2. Taxas da venda</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {field('Taxa da plataforma (%)', platformPct, setPlatformPct, 'Ex.: 12')}
          {field('Taxa de pagamento (%)', paymentPct, setPaymentPct, 'Ex.: 3,5')}
          {field('Comissão (%)', commissionPct, setCommissionPct)}
          {field('Impostos (%)', taxPct, setTaxPct)}
        </div>
        <NumHint extra="Informe apenas as taxas aplicáveis à sua venda." />
      </div>

      <div className="grid gap-2">
        <h3 className="font-semibold">3. Defina sua meta</h3>
        <select
          aria-label="Tipo de meta"
          className={inp}
          value={targetMode}
          onChange={(e) => setTargetMode(e.target.value as 'margin' | 'profit')}
        >
          <option value="margin">Margem líquida desejada (%)</option>
          <option value="profit">Lucro líquido desejado (R$)</option>
        </select>
        {field(
          targetMode === 'margin' ? 'Margem desejada (%)' : 'Lucro desejado (R$)',
          targetValue,
          setTargetValue,
          targetMode === 'margin' ? 'Ex.: 20' : 'Ex.: 30,00',
        )}
      </div>

      <Btn block onClick={calculate}>Calcular preço de venda</Btn>

      {result?.ok && (
        <div className="grid gap-3">
          <h3 className="font-semibold">Resultado do cálculo</h3>
          <div className="grid grid-cols-2 gap-2">
            <Stat
              label="Preço mínimo"
              value={brl(result.minPrice.priceCents / 100)}
            />
            <Stat
              label="Preço recomendado"
              value={brl(result.recommendedPrice.priceCents / 100)}
            />
          </div>
          <Breakdown data={result.recommendedPrice.breakdown} />
          <CopyButton get={() => copyResult} />
        </div>
      )}

      <div className="grid gap-3 rounded-xl border border-bd p-3">
        <h3 className="font-semibold">4. Simular um preço de venda</h3>
        {field('Preço que pretende cobrar (R$)', salePrice, setSalePrice)}
        <Btn ghost onClick={simulate}>Simular preço</Btn>

        {simulation?.ok && (
          <div className="grid gap-2">
            <Out>
              {simulation.loss
                ? 'Atenção: este preço gera prejuízo.'
                : simulation.meetsTarget
                  ? 'Este preço atinge sua meta de lucro.'
                  : 'Este preço não atinge sua meta de lucro.'}
            </Out>
            <Breakdown data={simulation.breakdown} />
          </div>
        )}
      </div>

      <p className="text-xs text-mt">
        Os impostos e as taxas devem ser informados por você. Os resultados são
        simulações e não substituem orientação contábil ou tributária.
      </p>
    </div>
  )
}
