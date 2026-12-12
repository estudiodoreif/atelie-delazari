import "server-only";
import { and, asc, eq, gte, max, sql } from "drizzle-orm";
import type { PontoDaSerie } from "@/painel/dinheiro/motor/investimentos";
import { somarDias } from "@/painel/dinheiro/motor/investimentos";
import { db } from "./db";
import * as t from "./schema";

// The Banco Central's daily series (29/11/2026), kept in dinheiro.indice: the CDI (SGS 12, % a day) and the dollar
// (SGS 1, selling rate). Public data from api.bcb.gov.br, asked with dates only. A series is checked at most every
// few hours; when the Banco Central doesn't answer, the screens go on with what is stored.

export type Serie = "cdi" | "dolar";
const CODIGO: Record<Serie, number> = { cdi: 12, dolar: 1 };
const INTERVALO_MS = 3 * 60 * 60 * 1000;

const paraBcb = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`;
const deBcb = (data: string) => `${data.slice(6, 10)}-${data.slice(3, 5)}-${data.slice(0, 2)}`;

async function buscarNoBcb(serie: Serie, de: string, ate: string): Promise<PontoDaSerie[]> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${CODIGO[serie]}/dados?formato=json&dataInicial=${paraBcb(de)}&dataFinal=${paraBcb(ate)}`;
  const resposta = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
  // Without data in the range, the API answers 404 or an object with "error".
  if (resposta.status === 404) return [];
  if (!resposta.ok) throw new Error(`BCB ${serie}: ${resposta.status}`);
  const corpo: unknown = await resposta.json();
  if (!Array.isArray(corpo)) return [];
  return corpo.flatMap((p: { data?: string; valor?: string }) => {
    const valor = Number(p.valor);
    return p.data && Number.isFinite(valor) ? [{ data: deBcb(p.data), valor }] : [];
  });
}

/** Daily series have a 10-year limit per request: longer ranges go in pieces. */
async function buscarPeriodo(serie: Serie, de: string, ate: string) {
  const pontos: PontoDaSerie[] = [];
  for (let inicio = de; inicio <= ate; inicio = somarDias(inicio, 3000)) {
    const fim = somarDias(inicio, 2999) < ate ? somarDias(inicio, 2999) : ate;
    pontos.push(...(await buscarNoBcb(serie, inicio, fim)));
  }
  return pontos;
}

async function guardar(serie: Serie, pontos: PontoDaSerie[]) {
  for (let i = 0; i < pontos.length; i += 500) {
    await db
      .insert(t.indice)
      .values(pontos.slice(i, i + 500).map((p) => ({ serie, data: p.data, valor: p.valor })))
      .onConflictDoNothing();
  }
}

/**
 * Makes sure the series covers `desde` up to the last published day. Asks the Banco Central only for what is
 * missing: older days than stored, or new days when the last check is a few hours old.
 */
export async function garantirSerie(serie: Serie, desde: string, hoje: string): Promise<void> {
  try {
    const [faixa] = await db.select({ ultima: max(t.indice.data) }).from(t.indice).where(eq(t.indice.serie, serie));
    const [verificacao] = await db.select().from(t.indiceVerificacao).where(eq(t.indiceVerificacao.serie, serie));
    const recente = verificacao && Date.now() - verificacao.verificadoEm.getTime() < INTERVALO_MS;

    // The dollar needs the rate of the days before the first purchase too (a purchase on a weekend).
    const inicio = serie === "dolar" ? somarDias(desde, -7) : desde;
    let cobertoDesde = verificacao?.cobertoDesde ?? null;
    const antigos = !cobertoDesde || inicio < cobertoDesde;
    const novos = Boolean(cobertoDesde) && !recente && Boolean(faixa?.ultima) && faixa.ultima! < hoje;
    if (!antigos && !novos) return;
    if (antigos) {
      await guardar(serie, await buscarPeriodo(serie, inicio, cobertoDesde ? somarDias(cobertoDesde, -1) : hoje));
      cobertoDesde = inicio;
    }
    if (novos) await guardar(serie, await buscarPeriodo(serie, somarDias(faixa.ultima!, 1), hoje));
    await db
      .insert(t.indiceVerificacao)
      .values({ serie, verificadoEm: new Date(), cobertoDesde })
      .onConflictDoUpdate({ target: t.indiceVerificacao.serie, set: { verificadoEm: sql`now()`, cobertoDesde } });
  } catch (erro) {
    console.warn("[dinheiro] índices do Banco Central:", erro instanceof Error ? erro.message : erro);
  }
}

export async function lerSerie(serie: Serie, desde: string): Promise<PontoDaSerie[]> {
  return db
    .select({ data: t.indice.data, valor: t.indice.valor })
    .from(t.indice)
    .where(and(eq(t.indice.serie, serie), gte(t.indice.data, desde)))
    .orderBy(asc(t.indice.data));
}
