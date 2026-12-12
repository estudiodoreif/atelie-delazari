# Atêlie Delazari

Site, loja (pedidos pelo WhatsApp) e painel de gestão do Atêlie Delazari. Next 16 + Payload 3 + Postgres.

| Endereço | O que é |
| --- | --- |
| `/` | O site e a loja. Catálogo, destaques, kit e depoimentos vêm do CMS. |
| `/painel` | O painel do ateliê: Hoje, Loja, Pedidos, Clientes, Caixa. |
| `/admin` | O admin do Payload, só para o estúdio. |

## Rodar no computador

1. Postgres rodando, com um banco `atelie_delazari`.
2. `cp .env.example .env` e preencha `DATABASE_URL` e `PAYLOAD_SECRET`.
3. `npm install`
4. `npm run seed` carrega madeiras, categorias, produtos, depoimentos e os dados da loja do site atual.
5. `npm run dev` e abra http://localhost:3000.

A primeira conta criada em `/admin` vira a conta do estúdio. A conta do ateliê (papel "dono") entra só no `/painel`.

## Publicar

Vercel + Neon (Postgres) + Vercel Blob (fotos). Variáveis no `.env.example`. O build de produção roda `npm run ci`, que aplica as migrações antes do `next build`.

Detalhes de arquitetura e regras para quem mexe no código: `AGENTS.md`.
