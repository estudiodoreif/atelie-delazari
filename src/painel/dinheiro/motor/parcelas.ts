import { dividirEmParcelas, somar, validarCentavos, type Centavos } from "./dinheiro";
import { ErroDadosMotor } from "./erros";
import { compararMeses, somarMeses, validarMes, type Mes } from "./mes";
import type { CompraParcelada, Parcela } from "./tipos";

export type ValorDaCompra = { valorTotal: Centavos } | { valorParcela: Centavos };

/** Gera as N parcelas em faturas seguidas (RM23 a RM26). */
export function gerarParcelas(valor: ValorDaCompra, quantidade: number, mesPrimeiraFatura: Mes): Parcela[] {
  validarMes(mesPrimeiraFatura, "mês da primeira fatura");
  let valores: Centavos[];
  if ("valorTotal" in valor) {
    valores = dividirEmParcelas(valor.valorTotal, quantidade);
  } else {
    validarCentavos(valor.valorParcela, "valor da parcela");
    if (!Number.isInteger(quantidade) || quantidade < 1) {
      throw new ErroDadosMotor(`Número de parcelas inválido: ${quantidade}.`);
    }
    valores = Array.from({ length: quantidade }, () => valor.valorParcela);
  }
  return valores.map((v, i) => ({
    numero: i + 1,
    total: quantidade,
    mes: somarMeses(mesPrimeiraFatura, i),
    valor: v,
    situacao: "prevista",
  }));
}

/** Cancelar mantém só as parcelas já pagas (RM27). */
export function cancelarParcelamento(compra: CompraParcelada): CompraParcelada {
  return { ...compra, parcelas: compra.parcelas.filter((p) => p.situacao === "paga") };
}

/** Quantas parcelas uma edição ou um cancelamento vai afetar (aviso do P04). */
export function parcelasNaoPagas(compra: CompraParcelada): number {
  return compra.parcelas.filter((p) => p.situacao !== "paga").length;
}

/** O que muda numa edição de parcelamento (RM51). Sem `valor`, o total da compra se mantém. */
export interface EdicaoParcelamento {
  quantidade: number;
  valor?: ValorDaCompra;
  /** Outro cartão; só vale enquanto nenhuma parcela foi paga. */
  cartaoId?: string;
  /** Mês da fatura da primeira parcela; todas andam juntas. Só vale enquanto nenhuma parcela foi paga. */
  mesPrimeiraFatura?: Mes;
}

export type ResultadoEdicao = { ok: true; compra: CompraParcelada } | { ok: false; motivo: string };

const formatarCentavos = (c: Centavos) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/ /g, " ");

/**
 * RM51: edita o número de parcelas, o valor e o cartão de uma compra parcelada. Parcelas pagas ou "já no
 * saldo inicial" não mudam de valor nem de mês. Bloqueios voltam como `motivo`, em texto para a tela.
 */
export function editarParcelamento(compra: CompraParcelada, edicao: EdicaoParcelamento): ResultadoEdicao {
  const n = edicao.quantidade;
  if (!Number.isInteger(n) || n < 1 || n > 72) return { ok: false, motivo: "Use de 1 a 72 parcelas." };
  if (!compra.parcelas.length) return { ok: false, motivo: "Essa compra não tem parcelas." };

  const fixa = (p: Parcela) => p.situacao === "paga" || Boolean(p.jaNoSaldoInicial);
  const fixas = compra.parcelas.filter(fixa);
  const ultimaFixa = Math.max(0, ...fixas.map((p) => p.numero));
  // Parcelas de antes do início do uso não estão no Planej (já saíram da conta): contam como pagas e não voltam.
  const primeira = Math.min(...compra.parcelas.map((p) => p.numero));
  if (n < ultimaFixa) {
    return { ok: false, motivo: `A parcela ${ultimaFixa} já foi paga, então o parcelamento precisa ter pelo menos ${ultimaFixa} parcelas.` };
  }
  if (n < primeira) {
    return {
      ok: false,
      motivo: `As parcelas 1 a ${primeira - 1} são de antes de você começar a usar as Finanças, então o parcelamento precisa ter pelo menos ${primeira} parcelas.`,
    };
  }
  const trocaCartao = edicao.cartaoId !== undefined && edicao.cartaoId !== compra.cartaoId;
  if (trocaCartao && fixas.length) {
    return { ok: false, motivo: "Já há parcelas pagas neste cartão. Para mudar de cartão, cancele o parcelamento e lance de novo no outro." };
  }

  // Mudar o mês da primeira fatura leva todas as parcelas o mesmo número de meses, como a troca de cartão.
  const primeiraAntes = compra.parcelas.reduce((a, b) => (a.numero <= b.numero ? a : b));
  if (edicao.mesPrimeiraFatura !== undefined) validarMes(edicao.mesPrimeiraFatura, "mês da primeira fatura");
  const deslocamento = edicao.mesPrimeiraFatura === undefined ? 0 : compararMeses(edicao.mesPrimeiraFatura, primeiraAntes.mes);
  if (deslocamento !== 0 && fixas.length) {
    return { ok: false, motivo: "Já há parcelas pagas: os meses não mudam. Para mudar, cancele o parcelamento e lance de novo." };
  }
  const origem = deslocamento ? compra.parcelas.map((p) => ({ ...p, mes: somarMeses(p.mes, deslocamento) })) : compra.parcelas;

  // Números de 1 a N: as que existem continuam; as novas seguem os meses de fatura em sequência (RM23).
  const porNumero = new Map(origem.map((p) => [p.numero, p]));
  const referencia = origem.reduce((a, b) => (a.numero <= b.numero ? a : b));
  const parcelas: Parcela[] = [];
  for (let numero = primeira; numero <= n; numero++) {
    const existente = porNumero.get(numero);
    parcelas.push(
      existente
        ? { ...existente, total: n }
        : { numero, total: n, mes: somarMeses(referencia.mes, numero - referencia.numero), valor: 0, situacao: "prevista" },
    );
  }

  const pago = somar(fixas.map((p) => p.valor));
  const abertas = parcelas.filter((p) => !fixa(p));
  const valor: ValorDaCompra = edicao.valor ?? { valorTotal: somar(compra.parcelas.map((p) => p.valor)) };

  if ("valorParcela" in valor) {
    validarCentavos(valor.valorParcela, "valor da parcela");
    if (valor.valorParcela < 0) return { ok: false, motivo: "O valor da parcela não pode ser negativo." };
    if (!abertas.length) return { ok: false, motivo: "Todas as parcelas já foram pagas: não há parcela para mudar o valor." };
    for (const p of abertas) p.valor = valor.valorParcela;
  } else {
    validarCentavos(valor.valorTotal, "total da compra");
    if (valor.valorTotal < pago) {
      return { ok: false, motivo: `O total não pode ser menor que o já pago (${formatarCentavos(pago)}).` };
    }
    const restante = valor.valorTotal - pago;
    if (!abertas.length) {
      if (restante !== 0) {
        return { ok: false, motivo: `Com ${n} parcelas, todas já pagas, o total fica em ${formatarCentavos(pago)}: não sobra parcela para a diferença.` };
      }
    } else {
      // RM24 aplicada ao que falta pagar: os centavos vão para a primeira parcela não paga.
      dividirEmParcelas(restante, abertas.length).forEach((v, i) => {
        abertas[i].valor = v;
      });
    }
  }

  // Trocar de cartão desfaz as ligações com provisões do cartão antigo (a provisão é de um cartão), e mudar de mês
  // desfaz as do mês antigo (cada parcela abate da provisão do mês da sua fatura, RM46).
  if (trocaCartao || deslocamento) for (const p of abertas) delete p.provisao;

  return { ok: true, compra: { ...compra, cartaoId: trocaCartao ? edicao.cartaoId! : compra.cartaoId, parcelas } };
}

/** Prévia do P04: quantas parcelas não pagas mudam, o valor típico antes e depois e os meses afetados. */
export function previaDaEdicao(antes: CompraParcelada, depois: CompraParcelada) {
  const aberta = (p: Parcela) => p.situacao !== "paga" && !p.jaNoSaldoInicial;
  const a = new Map(antes.parcelas.filter(aberta).map((p) => [p.numero, p]));
  const d = new Map(depois.parcelas.filter(aberta).map((p) => [p.numero, p]));
  const numeros = [...new Set([...a.keys(), ...d.keys()])].sort((x, y) => x - y);
  const mudadas = numeros.filter((n) => {
    const x = a.get(n);
    const y = d.get(n);
    return !x || !y || x.valor !== y.valor || x.mes !== y.mes || antes.cartaoId !== depois.cartaoId;
  });
  // O valor que a maioria das parcelas tem (a primeira pode levar os centavos a mais).
  const tipico = (lista: Parcela[]) => {
    const conta = new Map<Centavos, number>();
    for (const p of lista) conta.set(p.valor, (conta.get(p.valor) ?? 0) + 1);
    return [...conta.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
  };
  const depoisAbertas = [...d.values()].filter((p) => mudadas.includes(p.numero));
  const meses = depoisAbertas.map((p) => p.mes).sort();
  return {
    mudadas: mudadas.length,
    removidas: numeros.filter((n) => a.has(n) && !d.has(n)).length,
    valorAntes: tipico([...a.values()]),
    valorDepois: tipico([...d.values()]),
    primeiroMes: meses[0],
    ultimoMes: meses.at(-1),
    totalAntes: somar(antes.parcelas.map((p) => p.valor)),
    totalDepois: somar(depois.parcelas.map((p) => p.valor)),
  };
}
