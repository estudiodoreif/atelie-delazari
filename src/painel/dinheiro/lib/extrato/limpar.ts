import { normalizarDescricao } from "@/painel/dinheiro/lib/categorias";

/**
 * Chave de agrupamento de uma descrição (docs/importacao-extrato.md, "Limpeza da descrição"): sem datas, sem
 * sequências de 4 ou mais dígitos e sem o prefixo do meio de pagamento, que fica à parte.
 * "PIX ENVIADO 12/09 IMOBILIARIA SOL 4521" → { chave: "IMOBILIARIA SOL", meio: "PIX ENVIADO" }.
 */
const MEIOS = [
  "COMPRA NO DEBITO",
  "COMPRA NO CARTAO",
  "COMPRA DEBITO",
  "COMPRA CARTAO",
  "COMPRA",
  "PIX ENVIADO",
  "PIX RECEBIDO",
  "PIX TRANSF",
  "TRANSFERENCIA ENVIADA",
  "TRANSFERENCIA RECEBIDA",
  "TRANSFERENCIA PIX",
  "TRANSF PIX",
  "PIX",
  "PAGAMENTO DE BOLETO",
  "PAGAMENTO BOLETO",
  "PAG BOLETO",
  "BOLETO",
  "DEBITO AUTOMATICO",
  "DEB AUTOMATICO",
  "DEB AUT",
  "TED RECEBIDA",
  "TED ENVIADA",
  "TED",
  "DOC",
  "CREDITO EM CONTA",
];

export function limparDescricao(descricao: string): { chave: string; meio?: string } {
  // "NETFLIX.COM", "AMAZON.COM.BR": o domínio não faz parte do nome.
  let d = normalizarDescricao(descricao.replace(/\.com(\.br)?\b/gi, ""))
    // Datas como 12 09 ou 12 09 2026 (as barras já viraram espaço).
    .replace(/\b\d{1,2} \d{1,2}( \d{2,4})?\b/g, " ")
    .replace(/\b\d{4,}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  let meio: string | undefined;
  for (const m of MEIOS) {
    if (d === m || d.startsWith(`${m} `)) {
      meio = m;
      d = d.slice(m.length).trim();
      break;
    }
  }
  // Restos comuns de pagamento: "- ", "PARA", "DE".
  d = d.replace(/^(PARA|DE|A) /, "").trim();
  return { chave: d || meio || "SEM DESCRICAO", meio };
}

/** Descrição para mostrar: a primeira versão original do grupo, em caixa de frase, sem os números longos. */
export function descricaoParaMostrar(original: string, chave: string): string {
  const base = chave && chave !== "SEM DESCRICAO" ? chave : normalizarDescricao(original);
  return base
    .toLocaleLowerCase("pt-BR")
    .replace(/(^|\s)\S/g, (l) => l.toLocaleUpperCase("pt-BR"))
    .replace(/\b(De|Da|Do|Das|Dos|E|Em)\b/g, (p) => p.toLocaleLowerCase("pt-BR"));
}
