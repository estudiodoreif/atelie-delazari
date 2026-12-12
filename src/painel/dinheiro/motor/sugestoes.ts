import { mesNoIntervalo, somarMeses, type Mes } from "./mes";
import type { Provisao } from "./tipos";

/** RM40: no cartão, o mês da compra padrão é o anterior ao da fatura. */
export function mesDaCompraPadrao(mesDaFatura: Mes): Mes {
  return somarMeses(mesDaFatura, -1);
}

function ativaNoMes(provisao: Provisao, mes: Mes): boolean {
  if (!mesNoIntervalo(mes, provisao.mesInicio, provisao.mesFim)) return false;
  return !provisao.excecoes.some((e) => e.mes === mes && e.removida);
}

/**
 * RM46: no mês da compra, sugere primeiro a provisão da mesma categoria e depois a geral (sem categoria).
 * É só sugestão: o usuário confirma ou troca (RM31).
 */
export function sugerirProvisao(provisoes: Provisao[], mesDaCompra: Mes, categoriaId?: string): Provisao | undefined {
  const doMes = provisoes.filter((p) => ativaNoMes(p, mesDaCompra));
  return (
    (categoriaId ? doMes.find((p) => p.categoriaId === categoriaId) : undefined) ??
    doMes.find((p) => p.categoriaId === undefined)
  );
}

/** O mínimo que a escolha precisa saber de uma provisão já filtrada pelo mês e pela forma de pagamento. */
export interface ProvisaoCandidata {
  id: string;
  nome: string;
  categoriaId?: string | null;
  encerrada?: boolean;
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * RM46 na tela de lançar: entre as provisões do mês e da forma do gasto, qual vem escolhida para abater.
 * Ordem: a da mesma categoria; a de nome parecido com a descrição ("Mercado Beppler" → Mercado);
 * a geral (sem categoria), só se houver uma. Encerradas ficam de fora. Sem candidata, não abate.
 */
export function escolherProvisaoParaAbater<T extends ProvisaoCandidata>(
  candidatas: T[],
  gasto: { descricao: string; categoriaId?: string | null },
): T | undefined {
  const abertas = candidatas.filter((p) => !p.encerrada);
  const pelaCategoria = gasto.categoriaId ? abertas.find((p) => p.categoriaId === gasto.categoriaId) : undefined;
  if (pelaCategoria) return pelaCategoria;
  const d = normalizar(gasto.descricao);
  const peloNome =
    d.length >= 3
      ? abertas.find((p) => {
          const n = normalizar(p.nome);
          return n.length >= 3 && (d.includes(n) || n.includes(d));
        })
      : undefined;
  if (peloNome) return peloNome;
  const gerais = abertas.filter((p) => !p.categoriaId);
  return gerais.length === 1 ? gerais[0] : undefined;
}
