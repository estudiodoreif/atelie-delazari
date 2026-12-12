import config from "@payload-config";
import { getPayload } from "payload";
import { up as dinheiro } from "../../migrations/20261212_150000_dinheiro";
import { up as investimentos } from "../../migrations/20261212_150100_dinheiro_investimentos";
import { up as atelie } from "../../migrations/20261212_160000_atelie_nas_financas";

// Só no local: cria o schema "dinheiro" no banco do computador, onde o Payload faz push em vez de migrar
// (na produção, `payload migrate` roda as duas migrações no build). Pula o que já existe.
// Rodar: npx payload run src/painel/scripts/dinheiro-local.ts

const payload = await getPayload({ config });
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Só para o banco local.");
const db = payload.db.drizzle;
const existe = async (sql: string) => (await payload.db.pool.query(sql)).rows.length > 0;

if (await existe("select 1 from information_schema.schemata where schema_name = 'dinheiro'")) console.log("O schema dinheiro já existe.");
else {
  await dinheiro({ db, payload, req: {} as never });
  console.log("Schema dinheiro criado.");
}
if (await existe("select 1 from information_schema.tables where table_schema = 'dinheiro' and table_name = 'investimento'")) console.log("As tabelas de investimentos já existem.");
else {
  await investimentos({ db, payload, req: {} as never });
  console.log("Tabelas de investimentos criadas.");
}
if (await existe("select 1 from information_schema.columns where table_schema = 'dinheiro' and table_name = 'categoria' and column_name = 'lado'")) console.log("O ateliê já está nas Finanças.");
else {
  await atelie({ db, payload, req: {} as never });
  console.log("Colunas do ateliê criadas.");
}
process.exit(0);
