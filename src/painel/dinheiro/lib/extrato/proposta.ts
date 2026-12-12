import { sugerirCategoriaPorRegra } from "@/painel/dinheiro/lib/categorias";
import type { Centavos } from "@/painel/dinheiro/motor";
import { bancoNaDescricao } from "./bancos";
import { descricaoParaMostrar, limparDescricao } from "./limpar";
import { diasEntre, mediana, somarDias } from "./numeros";
import type { CartaoEncontrado, DeixadoDeFora, Extrato, GastoDoDiaADia, ItemQueSeRepete, LancamentoDoMes, Proposta, Transacao } from "./tipos";

/**
 * Monta a proposta da revisão a partir dos 90 dias do extrato (docs/importacao-extrato.md, "Como o app lê os 90
 * dias"). Puro: `hoje` é parâmetro. Os testes citam os casos CI1 a CI15.
 *
 * 1. Cada transação ganha uma chave (limpar.ts) e um papel: ignorada, fatura, recorrente ou dia a dia.
 * 2. O período é dividido em janelas de 30 dias contadas do fim para trás (um salário do dia 30 não some na virada).
 * 3. Recorrente: em pelo menos 2 janelas, no máximo 2 vezes por janela, valor fixo (até 15% da mediana) ou variável
 *    em todas as janelas e na categoria Casa e contas.
 * 4. O que já aconteceu no mês atual está no saldo de hoje (RM45): recorrentes ganham `jaNoMes`, o dia a dia vira
 *    lançamento "já no saldo inicial" e a reserva do mês fica só com o restante (CI10).
 */

const DIAS_DA_JANELA = 30;
const VARIACAO_FIXA = 0.15;
/** Até 2% de diferença, é o mesmo valor (arredondamentos, centavos de juros). */
const VARIACAO_IGUAL = 0.02;
/** Média mensal mínima para uma categoria virar reserva própria; o resto vai para "Outros gastos". */
const MINIMO_DA_RESERVA = 5_000;

const FATURA = /\b(PAGAMENTO (DE )?FATURA|PAGTO FATURA|PGTO FAT|PAG FAT|FATURA (DO )?CARTAO|NU PAGAMENTOS?|PAGAMENTO CARTAO|PAG CARTAO)\b/;
const TRANSFERENCIA_PROPRIA = /\b(TRANSF(ERENCIA)? ENTRE CONTAS|MESMA TITULARIDADE|APLICACAO|RESGATE|APLIC|RESG|CDB|POUPANCA|INVESTIMENTO|PORQUINHO|CAIXINHA|COFRINHO)\b/;
const RENDIMENTO = /\b(RENDIMENTO|REMUNERACAO|JUROS)\b/;
const SALARIO = /\b(SALARIO|PROVENTOS|FOLHA|PAGTO SALARIO|PAGAMENTO DE SALARIO|REMUNERACAO MENSAL)\b/;
const ESTORNO = /\b(ESTORNO|DEVOLUCAO|REEMBOLSO|CANCELAMENTO)\b/;

type Linha = Transacao & { chave: string; janela: number; mes: string };

export function montarProposta(extrato: Extrato, hoje: string): Proposta {
  const transacoes = extrato.transacoes;
  const inicio = transacoes[0].data;
  const fim = extrato.saldo && extrato.saldo.data > transacoes.at(-1)!.data ? extrato.saldo.data : transacoes.at(-1)!.data;
  const dias = diasEntre(inicio, fim) + 1;
  const mesAtual = hoje.slice(0, 7);
  const janelas = Math.min(3, Math.max(1, Math.ceil(dias / DIAS_DA_JANELA)));

  const linhas: Linha[] = transacoes.map((t) => ({
    ...t,
    chave: limparDescricao(t.descricao).chave,
    janela: Math.min(janelas - 1, Math.floor(diasEntre(t.data, fim) / DIAS_DA_JANELA)),
    mes: t.data.slice(0, 7),
  }));

  // 1. Ignorados: transferências entre contas próprias, rendimentos pequenos e pares compra/estorno (CI11, CI15).
  const ignoradas = new Set<Linha>();
  const motivo = new Map<Linha, DeixadoDeFora["motivo"]>();
  for (const l of linhas) {
    const normal = normalizada(l.descricao);
    if (TRANSFERENCIA_PROPRIA.test(normal)) marcar(l, "transferencia");
    else if (l.valor > 0 && RENDIMENTO.test(normal) && l.valor < 100) marcar(l, "rendimento");
  }
  for (const credito of linhas) {
    if (credito.valor <= 0 || ignoradas.has(credito)) continue;
    const ehEstorno = ESTORNO.test(normalizada(credito.descricao));
    const par = linhas.find(
      (d) => d.valor === -credito.valor && !ignoradas.has(d) && (ehEstorno || d.chave === credito.chave) && Math.abs(diasEntre(d.data, credito.data)) <= 60,
    );
    if (par) {
      marcar(credito, "estorno");
      marcar(par, "estorno");
    }
  }
  function marcar(l: Linha, m: DeixadoDeFora["motivo"]) {
    ignoradas.add(l);
    motivo.set(l, m);
  }

  const validas = linhas.filter((l) => !ignoradas.has(l));

  // 2. Faturas de cartão: agrupadas pelo banco citado (CI7).
  const faturas = new Map<string, Linha[]>();
  for (const l of validas) {
    if (l.valor >= 0) continue;
    const normal = normalizada(l.descricao);
    if (!FATURA.test(normal)) continue;
    const nome = bancoNaDescricao(normal) ?? "Cartão";
    faturas.set(nome, [...(faturas.get(nome) ?? []), l]);
  }
  const daFatura = new Set([...faturas.values()].flat());
  const cartoes: CartaoEncontrado[] = [...faturas.entries()].map(([nome, ls]) => {
    // Média das faturas: o total pago em cada janela, nas janelas com pagamento.
    const porJanela = somarPor(ls, (l) => l.janela);
    return {
      chave: `cartao:${nome}`,
      nome,
      diaVencimento: mediana(ls.map((l) => dia(l.data))),
      faturaMedia: arredondarReais(Math.round([...porJanela.values()].reduce((s, v) => s - v, 0) / porJanela.size)),
      pagaNesteMes: ls.some((l) => l.mes === mesAtual),
    };
  });

  // 3. Grupos que se repetem, separando entradas e saídas.
  const grupos = new Map<string, Linha[]>();
  for (const l of validas) {
    if (daFatura.has(l)) continue;
    const chave = `${l.valor > 0 ? "+" : "-"}${l.chave}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), l]);
  }
  const recorrentes: { chave: string; linhas: Linha[]; variavel: boolean }[] = [];
  for (const [chave, ls] of grupos) {
    const porJanela = contarPor(ls, (l) => l.janela);
    if (porJanela.size < 2 || janelas < 2) continue;
    if ([...porJanela.values()].some((n) => n > 2)) continue;
    // Janelas seguidas (algo que aparece em julho e outubro, mas não em agosto e setembro, não é mensal) e dia do
    // mês parecido (até 8 dias de diferença, contando a virada: dia 30 e dia 2 estão perto).
    const janelasDoGrupo = [...porJanela.keys()].sort((a, b) => a - b);
    if (janelasDoGrupo.at(-1)! - janelasDoGrupo[0] !== janelasDoGrupo.length - 1) continue;
    const diaTipico = mediana(ls.map((l) => dia(l.data)));
    if (ls.some((l) => Math.min(Math.abs(dia(l.data) - diaTipico), 31 - Math.abs(dia(l.data) - diaTipico)) > 8)) continue;
    const valores = ls.map((l) => Math.abs(l.valor));
    const meio = mediana(valores);
    const dentro = (limite: number) => valores.every((v) => Math.abs(v - meio) <= meio * limite);
    const categoria = sugerirCategoriaPorRegra(ls[0].descricao);
    // Luz, água e gás mudam todo mês: em Casa e contas, presentes em todas as janelas e com valores diferentes, entram
    // pela média (CI4). O resto é fixo se varia até 15% (entra pelo valor mais recente).
    const variavel = ls[0].valor < 0 && categoria === "Casa e contas" && porJanela.size === janelas && janelas >= 3 && !dentro(VARIACAO_IGUAL);
    if (variavel || dentro(VARIACAO_FIXA)) recorrentes.push({ chave, linhas: ls, variavel });
  }
  const dosRecorrentes = new Set(recorrentes.flatMap((r) => r.linhas));

  const itens: ItemQueSeRepete[] = recorrentes.map(({ chave, linhas: ls, variavel }) => {
    const ordenadas = [...ls].sort((a, b) => a.data.localeCompare(b.data));
    // Fixo: o valor mais recente. Variável: a média do que saiu em cada janela (CI4).
    const valor = variavel ? Math.round(ls.reduce((s, l) => s + Math.abs(l.valor), 0) / ls.length) : Math.abs(ordenadas.at(-1)!.valor);
    return {
      chave,
      descricao: descricaoParaMostrar(ordenadas.at(-1)!.descricao, limparDescricao(ordenadas.at(-1)!.descricao).chave),
      valor,
      dia: mediana(ls.map((l) => dia(l.data))),
      variavel,
      categoria: ls[0].valor < 0 ? sugerirCategoriaPorRegra(ls[0].descricao) : undefined,
      jaNoMes: ls.some((l) => l.mes === mesAtual),
      ocorrencias: ls.length,
    };
  });
  const entradas = itens.filter((i) => i.chave.startsWith("+"));
  const fixas = itens.filter((i) => i.chave.startsWith("-"));
  // Salário: a entrada com palavra de salário ou, sem ela, a maior (CI6).
  const salario = entradas.find((e) => SALARIO.test(e.descricao.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, ""))) ?? [...entradas].sort((a, b) => b.valor - a.valor)[0];
  for (const e of entradas) e.tipoReceita = e === salario ? "salario" : "outras";
  if (salario) salario.descricao = salario.descricao.length > 2 ? salario.descricao : "Salário";

  // 4. O dia a dia: saídas que não se repetem, somadas por categoria (CI5, CI10).
  const diaADiaLinhas = validas.filter((l) => l.valor < 0 && !daFatura.has(l) && !dosRecorrentes.has(l));
  const porCategoria = new Map<string, { total: number; noMes: number }>();
  const lancamentosDoMes: LancamentoDoMes[] = [];
  for (const l of diaADiaLinhas) {
    const categoria = sugerirCategoriaPorRegra(l.descricao) ?? "Outros";
    const atual = porCategoria.get(categoria) ?? { total: 0, noMes: 0 };
    atual.total += -l.valor;
    if (l.mes === mesAtual) {
      atual.noMes += -l.valor;
      lancamentosDoMes.push({ descricao: descricaoParaMostrar(l.descricao, l.chave), valor: -l.valor, data: l.data, categoria });
    }
    porCategoria.set(categoria, atual);
  }
  // Média por mês de 30 dias: com um extrato curto, não divide por janelas incompletas.
  const meses = Math.max(1, dias / DIAS_DA_JANELA);
  const diaADia: GastoDoDiaADia[] = [];
  let outros = { total: 0, noMes: 0 };
  for (const [categoria, v] of [...porCategoria.entries()].sort((a, b) => b[1].total - a[1].total)) {
    const media = arredondarReais(v.total / meses);
    if (media >= MINIMO_DA_RESERVA && categoria !== "Outros") diaADia.push(gasto(categoria, media, v.noMes));
    else outros = { total: outros.total + v.total, noMes: outros.noMes + v.noMes };
  }
  const mediaOutros = arredondarReais(outros.total / meses);
  if (mediaOutros >= 1_000) diaADia.push(gasto("Outros", mediaOutros, outros.noMes));

  // 5. O que ficou de fora, agrupado.
  const fora = new Map<string, DeixadoDeFora>();
  for (const l of ignoradas) {
    const m = motivo.get(l)!;
    const chave = `${m}:${l.chave}`;
    const atual = fora.get(chave) ?? { chave, descricao: descricaoParaMostrar(l.descricao, l.chave), motivo: m, ocorrencias: 0, total: 0 };
    atual.ocorrencias += 1;
    atual.total += l.valor;
    fora.set(chave, atual);
  }

  // 6. Saldo de hoje: do arquivo, com aviso se o extrato termina antes de ontem; vazio se terminou há mais de 7 dias.
  const atraso = diasEntre(fim, hoje);
  const extratoAntigo = atraso > 7;
  return {
    banco: extrato.banco,
    formato: extrato.formato,
    inicio,
    fim,
    dias,
    transacoes: transacoes.length,
    saldo: extrato.saldo && !extratoAntigo ? extrato.saldo.valor : undefined,
    avisos: { periodoCurto: dias < 60, saldoDesatualizado: atraso > 1, extratoAntigo },
    entradas,
    fixas,
    cartoes,
    diaADia,
    lancamentosDoMes: lancamentosDoMes.sort((a, b) => b.data.localeCompare(a.data)),
    deixadosDeFora: [...fora.values()],
  };
}

function gasto(categoria: string, mediaMensal: Centavos, gastoNoMes: Centavos): GastoDoDiaADia {
  return { categoria, mediaMensal, gastoNoMes, restanteNoMes: Math.max(0, mediaMensal - gastoNoMes) };
}

function normalizada(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ");
}

const dia = (data: string) => Number(data.slice(8, 10));

/** Arredonda para reais inteiros (as reservas não precisam de centavos). */
function arredondarReais(c: number): Centavos {
  return Math.round(c / 100) * 100;
}

function contarPor<T>(lista: T[], chave: (t: T) => number): Map<number, number> {
  const m = new Map<number, number>();
  for (const t of lista) m.set(chave(t), (m.get(chave(t)) ?? 0) + 1);
  return m;
}

function somarPor(lista: Linha[], chave: (l: Linha) => number): Map<number, number> {
  const m = new Map<number, number>();
  for (const l of lista) m.set(chave(l), (m.get(chave(l)) ?? 0) + l.valor);
  return m;
}

/** O último dia do extrato menos `n` dias, para os testes montarem datas. */
export const diasAntes = (data: string, n: number) => somarDias(data, -n);
