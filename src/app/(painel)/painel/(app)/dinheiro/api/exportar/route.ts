import { carregarDadosMotor, carregarEdicoes, listarCartoes } from "@/painel/dinheiro/dados/leitura";
import { getSession } from "@/painel/auth";
import { mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses, somarMeses } from "@/painel/dinheiro/motor";

/**
 * T46 / M12: exporta tudo em CSV (do início do uso até 24 meses à frente): receitas, despesas, parcelas,
 * contas fixas mês a mês, provisões e ajustes. Separador ";" e vírgula decimal, para abrir direto no Excel em português.
 */
export async function GET() {
  const { user } = await getSession();
  if (!user) return new Response("Entre no painel para isso.", { status: 401 });
  const usuarioId = String(user.id);
  const [dados, cartoes] = await Promise.all([carregarDadosMotor(usuarioId), listarCartoes(usuarioId)]);
  if (!dados) return new Response("Nada para exportar ainda.", { status: 404 });

  const mesAtual = mesDeHoje();
  const ultimo = somarMeses(mesAtual, 24);
  const projecao = calcularProjecao(dados, { mesAtual, quantidadeMeses: compararMeses(ultimo, dados.mesInicio) + 1 });
  const nomeCartao = new Map(cartoes.map((c) => [c.id, c.nome]));
  const valor = (centavos: number) => (centavos / 100).toFixed(2).replace(".", ",");
  // Texto que começa com = + - @ (ou tab/retorno) vira fórmula no Excel: um apóstrofo na frente o mantém como texto.
  // Valores e meses (só dígitos, vírgula, hífen e barra) passam direto.
  const semFormula = (texto: string) => (/^[=+\-@\t\r]/.test(texto) && !/^-?[\d.,]+$/.test(texto) ? `'${texto}` : texto);
  const celula = (bruto: string) => {
    const texto = semFormula(bruto);
    return /[;"\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const ORIGEM: Record<string, string> = { lancamento: "avulso", recorrente: "conta fixa", parcela: "parcela", receita: "receita", recebimentoPJ: "freelance PJ", ajuste: "ajuste" };
  const GRUPO: Record<string, string> = { receita: "Receita", fixa: "Fixa", debito: "Débito", cartao: "Cartão", ajuste: "Ajuste" };

  // Data da compra (item 2.1), quando existe: lançamentos e compras parceladas.
  const { datas } = await carregarEdicoes(usuarioId, projecao.meses.map((m) => m.mes));
  const dataBr = (d?: string) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "");
  const linhas = [["mes", "data", "grupo", "cartao", "descricao", "valor", "situacao", "origem", "parcela"].join(";")];
  for (const m of projecao.meses) {
    for (const i of m.itens) {
      linhas.push(
        [
          m.mes,
          dataBr(datas.get(i.id)),
          GRUPO[i.grupo],
          i.cartaoId ? (nomeCartao.get(i.cartaoId) ?? "") : "",
          i.descricao,
          valor(i.valor),
          i.jaNoSaldoInicial ? "já no saldo inicial" : i.realizado ? (i.grupo === "receita" ? "recebida" : "paga") : "prevista",
          ORIGEM[i.origem],
          i.parcela ? `${i.parcela.numero}/${i.parcela.total}` : "",
        ]
          .map(celula)
          .join(";"),
      );
    }
    for (const p of m.provisoes) {
      linhas.push(
        [m.mes, "", "Reserva", p.forma?.tipo === "cartao" ? (nomeCartao.get(p.forma.cartaoId) ?? "") : "", p.nome, valor(p.restante), p.encerrada ? "encerrada" : "estimada", `estimado ${valor(p.estimado)}, gasto ${valor(p.abatido)}`, ""]
          .map(celula)
          .join(";"),
      );
    }
  }
  // BOM para o Excel reconhecer acentos (UTF-8).
  return new Response("﻿" + linhas.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="dinheiro-${mesAtual}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
