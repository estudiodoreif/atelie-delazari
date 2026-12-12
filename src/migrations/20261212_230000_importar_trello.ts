import { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { importarTrello } from '../seed/trello'

/** Dados, não esquema: traz o quadro do Trello do ateliê para o painel (src/seed/trello.ts). Roda uma vez. */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await importarTrello(payload, req)
}

/** Não desfaz: o que veio do Trello pode já ter sido editado no painel. */
export async function down(_: MigrateDownArgs): Promise<void> {}
