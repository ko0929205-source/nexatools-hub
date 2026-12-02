# NexaTools Hub (Nexa Digital)

React 19 + TypeScript + Tailwind CSS 4 + React Router 7 + Vite 7. 15 ferramentas, URLs reais (`/gerador-de-senhas`, `/calculadora-de-juros`…).

## Rodar
```bash
npm install
npm run dev        # desenvolvimento
npm test           # testes da lógica (Node >= 22.18)
npm run build      # tsc + vite build + sitemap/robots
npm run preview
```

## Domínio, sitemap e robots.txt
Copie `.env.example` para `.env` e defina `VITE_SITE_URL=https://seu-dominio` **só quando o domínio existir**.
O build gera `dist/sitemap.xml` e `dist/robots.txt` com essa URL. Sem ela, nenhum sitemap é gerado (nenhum domínio é inventado)
e as páginas não emitem `canonical`.

## Estrutura
- `src/data/tools.json`: metadados e textos SEO de cada ferramenta (slug, título, descrição, passos).
- `src/lib/`: lógica pura e testada (texto, matemática, unidades, senha, moedas).
- `src/tools/`: um componente por ferramenta + `index.tsx` (registro).
- `src/pages/pages.tsx`, `src/components.tsx`, `src/useSEO.ts`: páginas, layout e SEO por rota.
- Nova ferramenta: item no JSON + componente + linha em `src/tools/index.tsx` (sitemap e rota entram sozinhos).

## Hospedagem
SPA com fallback para `index.html` (`public/_redirects` para Cloudflare Pages/Netlify, `vercel.json` para Vercel).
Links antigos `#id` redirecionam para as URLs novas.

## Pendências conhecidas
- Sem pré-renderização: o Google executa JavaScript, mas HTML estático por rota melhoraria o SEO (ex.: pré-render com `vite-react-ssg`).
- Contato/Privacidade/Termos são modelos; coloque o e-mail oficial e revise juridicamente.
- AdSense: só o espaço reservado (`AdSlot`); nenhum anúncio ou pagamento implementado.
