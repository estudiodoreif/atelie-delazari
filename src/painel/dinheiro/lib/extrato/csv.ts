import { centavosDoTexto, dataDoTexto } from "./numeros";
import type { ErroDeLeitura, Extrato, Mapeamento, PedidoDeMapeamento, Transacao } from "./tipos";

/**
 * Lê um CSV de extrato. Cada banco tem o seu; o leitor descobre o separador, procura a linha de cabeçalho pelas
 * palavras (data, valor, descrição, histórico, saldo) e o formato do número. Se faltar data, valor ou descrição,
 * devolve um pedido de mapeamento para a tela "Qual coluna é o quê?".
 */

/** Divide uma linha respeitando aspas ("Padaria; centro";-12,00). */
export function dividirLinha(linha: string, separador: string): string[] {
  const campos: string[] = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (aspas && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else aspas = !aspas;
    } else if (c === separador && !aspas) {
      campos.push(atual.trim());
      atual = "";
    } else atual += c;
  }
  campos.push(atual.trim());
  return campos;
}

function descobrirSeparador(linhas: string[]): string {
  const candidatos = [";", ",", "\t"];
  const amostra = linhas.slice(0, 20);
  // O separador que mais linhas dividem no mesmo número de colunas (e em mais de uma).
  let melhor = ";";
  let pontos = -1;
  for (const s of candidatos) {
    const contagens = amostra.map((l) => dividirLinha(l, s).length).filter((n) => n > 1);
    if (!contagens.length) continue;
    const moda = contagens.sort((a, b) => contagens.filter((x) => x === b).length - contagens.filter((x) => x === a).length)[0];
    const p = contagens.filter((n) => n === moda).length * 10 + moda;
    if (p > pontos) {
      pontos = p;
      melhor = s;
    }
  }
  return melhor;
}

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Acha as colunas pelo nome. */
function mapearPeloCabecalho(cabecalho: string[]): Partial<Mapeamento> {
  const nomes = cabecalho.map(semAcento);
  const achar = (...palavras: RegExp[]) => {
    for (const p of palavras) {
      const i = nomes.findIndex((n) => p.test(n));
      if (i >= 0) return i;
    }
    return undefined;
  };
  return {
    data: achar(/^data\b/, /data/, /^date$/),
    valor: achar(/^valor\b/, /valor/, /^amount$/, /quantia/),
    descricao: achar(/^descri/, /historico/, /lancamento/, /^memo$/, /^title$/, /identifica/),
    saldo: achar(/^saldo/),
  };
}

function completo(m: Partial<Mapeamento>): m is Mapeamento {
  return m.data !== undefined && m.valor !== undefined && m.descricao !== undefined && m.descricao !== m.data && m.valor !== m.data;
}

export function lerCsv(texto: string, mapeamento?: Mapeamento & { linhaDoCabecalho?: number; separador?: string }): Extrato | PedidoDeMapeamento | ErroDeLeitura {
  const linhas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (!linhas.length) return { erro: "vazio" };
  const separador = mapeamento?.separador ?? descobrirSeparador(linhas);
  const divididas = linhas.map((l) => dividirLinha(l, separador));
  if (Math.max(...divididas.map((d) => d.length)) < 2) return { erro: "formato" };

  // A linha de cabeçalho: a primeira com nome de data e de valor (o Inter tem 4 linhas de resumo antes).
  let cabecalho = mapeamento?.linhaDoCabecalho ?? divididas.findIndex((d) => completo(mapearPeloCabecalho(d)));
  const mapa: Partial<Mapeamento> = mapeamento ?? (cabecalho >= 0 ? mapearPeloCabecalho(divididas[cabecalho]) : {});
  if (!completo(mapa)) {
    // Sem cabeçalho reconhecível: sugere a linha mais comum como início dos dados e pede o mapeamento.
    cabecalho = Math.max(0, divididas.findIndex((d) => d.some((c) => dataDoTexto(c))) - 1);
    const colunas = divididas[cabecalho].map((c, i) => c || `Coluna ${i + 1}`);
    return { pedido: "mapeamento", colunas, amostra: divididas.slice(cabecalho + 1, cabecalho + 6), separador, linhaDoCabecalho: cabecalho };
  }

  const dados = divididas.slice(cabecalho + 1);
  // Vírgula decimal se os valores terminam em ",dd" (1.234,56); senão, ponto.
  const amostraValores = dados.map((d) => d[mapa.valor!] ?? "").filter(Boolean).slice(0, 30);
  const decimal: "," | "." = amostraValores.filter((v) => /,\d{1,2}\s*$/.test(v)).length >= amostraValores.filter((v) => /\.\d{1,2}\s*$/.test(v)).length ? "," : ".";

  const transacoes: Transacao[] = [];
  let saldo: { valor: number; data: string } | undefined;
  // Arquivo do mais novo para o mais antigo: no mesmo dia, o saldo final é o da primeira linha, não o da última.
  const datas = dados.map((d) => dataDoTexto(d[mapa.data!] ?? "")).filter((x): x is string => Boolean(x));
  const decrescente = datas.length > 1 && datas[0] > datas[datas.length - 1];
  for (const d of dados) {
    const data = dataDoTexto(d[mapa.data!] ?? "");
    const valor = centavosDoTexto(d[mapa.valor!] ?? "", decimal);
    if (!data || valor === null) continue;
    transacoes.push({ data, descricao: (d[mapa.descricao!] ?? "").trim(), valor });
    if (mapa.saldo !== undefined) {
      const s = centavosDoTexto(d[mapa.saldo] ?? "", decimal);
      // O saldo do dia mais recente (os bancos ordenam de jeitos diferentes).
      if (s !== null && (!saldo || (decrescente ? data > saldo.data : data >= saldo.data))) saldo = { valor: s, data };
    }
  }
  if (!transacoes.length) return { erro: "vazio" };
  transacoes.sort((a, b) => a.data.localeCompare(b.data));
  return { formato: "csv", transacoes, saldo };
}
