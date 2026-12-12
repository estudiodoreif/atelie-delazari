import type { Centavos, Mes } from "@/painel/dinheiro/motor";

const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ABREV_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const numero = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 123456 → "R$ 1.234,56". O sinal de menos é o tipográfico (−), mais legível em tabela. */
export function formatarReais(valor: Centavos): string {
  return reais.format(valor / 100).replace("-", "−");
}

/** 123456 → "1.234,56", sem o símbolo, para colunas da grade. */
export function formatarNumero(valor: Centavos): string {
  return numero.format(valor / 100).replace("-", "−");
}

const umaCasa = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Valor curto para rótulo de gráfico, em reais: "340", "−340", "2,1 mil", "11 mil", "1,2 mi". */
export function formatarResumido(valor: Centavos): string {
  const r = Math.round(Math.abs(valor) / 100);
  const sinal = valor < 0 && r > 0 ? "−" : "";
  if (r < 1000) return `${sinal}${r}`;
  if (r < 999_500) return `${sinal}${r < 9_950 ? umaCasa.format(r / 1000) : Math.round(r / 1000)} mil`;
  return `${sinal}${umaCasa.format(r / 1_000_000)} mi`;
}

/**
 * Lê o que a pessoa digitou: aceita "1.234,56", "1234,56", "1234.56", "R$ 12" e "-50".
 * Devolve centavos, ou null se não for um valor.
 */
export function lerReais(texto: string): Centavos | null {
  let t = texto.trim().replace(/\s/g, "").replace(/^R\$/i, "").replace("−", "-");
  if (!t) return null;
  const negativo = t.startsWith("-");
  t = t.replace(/^[-+]/, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(",", ".");
  else if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [inteiro, fracao = ""] = t.split(".");
  const centavos = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  if (!Number.isSafeInteger(centavos)) return null;
  return negativo ? -centavos : centavos;
}

/** Centavos → texto para preencher um campo: 123456 → "1.234,56". */
export function reaisParaCampo(valor: Centavos): string {
  return formatarNumero(valor).replace("−", "-");
}

/** "2026-10" → "out 26" */
export function mesCurto(mes: Mes): string {
  const [ano, m] = mes.split("-");
  return `${ABREV_MES[Number(m) - 1]} ${ano.slice(2)}`;
}

/** "2026-10" → "outubro de 2026" */
export function mesLongo(mes: Mes): string {
  const [ano, m] = mes.split("-");
  return `${NOMES_MES[Number(m) - 1]} de ${ano}`;
}

/** "2026-10" → "Outubro" */
export function nomeDoMes(mes: Mes): string {
  const nome = NOMES_MES[Number(mes.split("-")[1]) - 1];
  return nome[0].toUpperCase() + nome.slice(1);
}

/** A data de hoje no fuso de São Paulo, "AAAA-MM-DD". */
export function dataDeHoje(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** O mês de hoje no fuso de São Paulo. Fica fora do motor, que não lê o relógio (RM4). */
export function mesDeHoje(agora = new Date()): Mes {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" })
    .formatToParts(agora);
  const ano = partes.find((p) => p.type === "year")!.value;
  const mes = partes.find((p) => p.type === "month")!.value;
  return `${ano}-${mes}`;
}

/** Dias que faltam no mês de `hoje` ("AAAA-MM-DD"), contando hoje (RM52: livre por dia). */
export function diasQueFaltamNoMes(hoje: string): number {
  const [ano, mes, dia] = hoje.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return ultimo - dia + 1;
}

/** "31/10": o último dia do mês "AAAA-MM". */
export function ultimoDiaDoMes(mes: string): string {
  const [ano, m] = mes.split("-").map(Number);
  return `${new Date(Date.UTC(ano, m, 0)).getUTCDate()}/${String(m).padStart(2, "0")}`;
}

const DIAS_DA_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** "terça, 6 de outubro": o dia de `hoje` ("AAAA-MM-DD", já em São Paulo), para a linha de contexto do Início. */
export function diaDeHoje(hoje: string): string {
  const [ano, mes, dia] = hoje.split("-").map(Number);
  const semana = DIAS_DA_SEMANA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()];
  return `${semana}, ${dia} de ${NOMES_MES[mes - 1]}`;
}

/** "sexta", "sábado": o dia da semana de uma data ("AAAA-MM-DD"), para "vence sexta". */
export function diaDaSemana(data: string): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  return DIAS_DA_SEMANA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()];
}
