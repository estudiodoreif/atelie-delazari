<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Atêlie Delazari · site, loja e painel

**Status:** em desenvolvimento (fases 1–3 prontas no local, sem deploy) · **Versão:** 0.1 · **Atualizado:** 12/12/2026

Um só projeto Next com três partes, cada uma com seu layout raiz:

- `src/app/(site)/`: o site público (a loja). Lê tudo do CMS por `src/lib/cms.ts` (`getVitrine()`); pedidos vão para o WhatsApp com mensagens montadas em `src/lib/loja.ts`. Não há checkout.
- `src/app/(painel)/painel/`: o painel do cliente (white label do `/studio` do gustavo-reif). Telas em `src/painel/telas/`, núcleo de UI em `src/painel/ui/` (mesmos nomes de arquivo do studio, para portar melhorias), dados em `src/painel/dados.ts`, gravações em `src/painel/acoes.ts`.
- `src/app/(payload)/admin`: o admin do Payload, só para o estúdio (papel `estudio`).

Regras:

- Marca, cores e lugares do painel ficam só em `src/painel/painel.config.ts`. Outra marca = outro config.
- Dinheiro sempre em centavos (inteiro). `src/painel/formato.ts` converte.
- Toda leitura do painel passa por `requireUser()`; toda ação por `sessao()` com `overrideAccess: false`. Pedidos, clientes, lançamentos e usuários nunca são públicos (403 sem login); produtos, categorias, madeiras e depoimentos só aparecem publicados/ativos.
- Mudou uma coleção? `npm run generate:types` e, para produção, `npx payload migrate:create <nome>`. O banco local usa `push`; produção só migrações (`npm run ci`).
- Módulos `"use client"` só exportam componentes: valores iniciais (produto/pedido/cliente em branco) moram em `src/painel/produto.ts`, `pedido.ts`, `cliente.ts`.
- Confirmar um pedido lança sinal e restante no Caixa (`src/collections/Pedidos.ts`, chaves `pedido:<id>:sinal|restante`); cancelar tira o que não foi pago.

Rodar no local: Postgres com o banco `atelie_delazari`, `.env` a partir do `.env.example`, `npm install`, `npm run seed` (carga do site atual), `npm run dev`.
