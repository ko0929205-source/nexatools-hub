import { useState } from 'react'
import { Btn, CopyButton, Out, Row, Stat, inp, useToast } from '../ui'
import { cleanSpaces, countLines, joinLines, lorem, lower, sentenceCase, summarize, titleCase, upper } from '../lib/text'

function TextTool({ ops }: { ops: [string, (v: string) => string][] }) {
  const toast = useToast()
  const [v, setV] = useState('')
  const [out, setOut] = useState('')
  const run = (f: (v: string) => string) => {
    if (!v.trim()) return toast('Digite um texto primeiro', true)
    setOut(f(v)); toast('Pronto!')
  }
  return (
    <div className="grid gap-3">
      <textarea aria-label="Texto" className={inp + ' min-h-36'} placeholder="Cole ou digite seu texto aqui…" value={v} onChange={(e) => setV(e.target.value)} />
      <Row>{ops.map(([l, f]) => <Btn key={l} onClick={() => run(f)}>{l}</Btn>)}<CopyButton get={() => out} /></Row>
      <Out>{out}</Out>
    </div>
  )
}

export const CaseConverter = () => (
  <TextTool ops={[['MAIÚSCULAS', upper], ['minúsculas', lower], ['Título', titleCase], ['Frase', sentenceCase]]} />
)
export const SpaceRemover = () => (
  <TextTool ops={[['Remover espaços duplicados', cleanSpaces], ['Remover todas as quebras de linha', joinLines]]} />
)

export function LineCounter() {
  const [v, setV] = useState('')
  const s = countLines(v)
  return (
    <div className="grid gap-3">
      <textarea aria-label="Texto" className={inp + ' min-h-36'} placeholder="Cole seu texto…" value={v} onChange={(e) => setV(e.target.value)} />
      <div className="grid grid-cols-3 gap-2"><Stat label="Linhas" value={s.total} /><Stat label="Preenchidas" value={s.filled} /><Stat label="Vazias" value={s.empty} /></div>
    </div>
  )
}

export function TextGenerator() {
  const toast = useToast()
  const [n, setN] = useState('3')
  const [out, setOut] = useState('')
  return (
    <div className="grid gap-3">
      <label>Parágrafos: <input aria-label="Parágrafos" className={inp + ' mt-1'} type="number" min={1} max={20} value={n} onChange={(e) => setN(e.target.value)} /></label>
      <Row><Btn onClick={() => { setOut(lorem(+n)); toast('Texto gerado!') }}>Gerar</Btn><CopyButton get={() => out} /></Row>
      <Out>{out}</Out>
    </div>
  )
}

export function Summarizer() {
  const toast = useToast()
  const [v, setV] = useState('')
  const [n, setN] = useState('3')
  const [out, setOut] = useState('')
  const go = () => {
    const r = summarize(v, +n)
    if (r === null) return toast('Use um texto com ao menos 2 frases', true)
    setOut(r); toast('Resumo pronto!')
  }
  return (
    <div className="grid gap-3">
      <textarea aria-label="Texto" className={inp + ' min-h-36'} placeholder="Cole um texto longo…" value={v} onChange={(e) => setV(e.target.value)} />
      <Row>
        <label>Frases: <input aria-label="Número de frases" className={inp + ' w-20'} type="number" min={1} max={10} value={n} onChange={(e) => setN(e.target.value)} /></label>
        <Btn onClick={go}>Resumir</Btn><CopyButton get={() => out} />
      </Row>
      <Out>{out}</Out>
    </div>
  )
}
