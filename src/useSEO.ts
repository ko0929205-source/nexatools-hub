import { useEffect } from 'react'

interface SEO { title: string; description: string; path: string; noindex?: boolean; jsonLd?: object }

function upsert(tag: 'meta' | 'link', key: string, keyVal: string, attr: string, val: string) {
  let e = document.head.querySelector<HTMLElement>(`${tag}[${key}="${keyVal}"]`)
  if (!e) { e = document.createElement(tag); e.setAttribute(key, keyVal); document.head.appendChild(e) }
  e.setAttribute(attr, val)
}
const base = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').trim().replace(/\/$/, '')

export function useSEO({ title, description, path, noindex, jsonLd }: SEO) {
  const ldText = jsonLd ? JSON.stringify(jsonLd) : ''
  useEffect(() => {
    document.title = title
    upsert('meta', 'name', 'description', 'content', description)
    upsert('meta', 'name', 'robots', 'content', noindex ? 'noindex,follow' : 'index,follow')
    upsert('meta', 'property', 'og:title', 'content', title)
    upsert('meta', 'property', 'og:description', 'content', description)
    upsert('meta', 'property', 'og:type', 'content', 'website')
    upsert('meta', 'property', 'og:locale', 'content', 'pt_BR')
    if (base) { // canonical só existe com domínio real configurado
      upsert('link', 'rel', 'canonical', 'href', base + path)
      upsert('meta', 'property', 'og:url', 'content', base + path)
    }
    let ld = document.getElementById('ld-json')
    if (ldText) {
      if (!ld) { ld = document.createElement('script'); ld.id = 'ld-json'; ld.setAttribute('type', 'application/ld+json'); document.head.appendChild(ld) }
      ld.textContent = ldText
    } else ld?.remove()
  }, [title, description, path, noindex, ldText])
}
