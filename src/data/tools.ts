
import raw from './tools.json'

export interface Tool {
  id: string
  slug: string
  category: 'Produtividade' | 'Texto' | 'Utilidades' | 'Vendas'
  name: string
  description: string
  icon: string
  popular: boolean
  about: string
  steps: string[]
}

export const tools = raw as Tool[]

export const categories = [
  'Produtividade',
  'Texto',
  'Utilidades',
  'Vendas',
] as const

export const toolBySlug = (slug?: string) =>
  tools.find((t) => t.slug === slug)

export const toolById = (id: string) =>
  tools.find((t) => t.id === id)
