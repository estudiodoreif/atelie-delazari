import path from "node:path";
import { fileURLToPath } from "node:url";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import { pt } from "@payloadcms/translations/languages/pt";
import { buildConfig } from "payload";
import sharp from "sharp";
import { Categorias } from "./collections/Categorias";
import { Clientes } from "./collections/Clientes";
import { Depoimentos } from "./collections/Depoimentos";
import { Lancamentos } from "./collections/Lancamentos";
import { Notas } from "./collections/Notas";
import { Madeiras } from "./collections/Madeiras";
import { Midia } from "./collections/Midia";
import { Pedidos } from "./collections/Pedidos";
import { Produtos } from "./collections/Produtos";
import { Usuarios } from "./collections/Usuarios";
import { Loja } from "./globals/Loja";
import { Links } from "./globals/Links";
import { ImagensDoSite } from "./globals/ImagensDoSite";

/**
 * O Payload roda dentro do Next: o /admin (só o estúdio) e a API em src/app/(payload). O site e o painel
 * não chamam a API por HTTP: leem o banco pela Local API (src/lib/cms.ts e src/painel/dados.ts).
 *
 * Ambiente (ver .env.example): DATABASE_URL, PAYLOAD_SECRET e, em produção, BLOB_READ_WRITE_TOKEN.
 */

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default buildConfig({
  admin: {
    user: Usuarios.slug,
    // process.cwd() e não a pasta deste arquivo: no `next dev` o Turbopack empacota a config e o
    // import.meta.url aponta para dentro do pacote, e os componentes sumiriam do import map.
    importMap: { baseDir: path.resolve(process.cwd(), "src") },
    meta: { titleSuffix: " · Atêlie Delazari" },
  },
  i18n: { supportedLanguages: { pt }, fallbackLanguage: "pt" },
  // Loja (pública, só o que está no ar): produtos, madeiras, categorias, depoimentos e fotos.
  // Painel (privado, só logado): clientes, pedidos e o caixa.
  collections: [Produtos, Madeiras, Categorias, Depoimentos, Midia, Clientes, Pedidos, Lancamentos, Notas, Usuarios],
  globals: [Loja, Links, ImagensDoSite],
  secret: process.env.PAYLOAD_SECRET ?? "",
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL },
    // Esquema empurrado sozinho só contra banco local. Produção recebe migrations
    // (`npx payload migrate:create <nome>`), aplicadas no build da Vercel (`npm run ci`).
    push: /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? ""),
  }),
  sharp,
  plugins: [
    vercelBlobStorage({
      enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      collections: { midia: { disablePayloadAccessControl: true } },
      token: process.env.BLOB_READ_WRITE_TOKEN,
    }),
  ],
});
