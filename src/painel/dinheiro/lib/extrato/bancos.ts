/** Bancos que o onboarding oferece, com o código (BANKID no OFX) e os nomes que aparecem nas descrições. */
export const BANCOS = [
  { id: "nubank", nome: "Nubank", codigo: "260", palavras: ["NUBANK", "NU PAGAMENTOS", "NU PAGAMENTO"] },
  { id: "itau", nome: "Itaú", codigo: "341", palavras: ["ITAU", "ITAUCARD"] },
  { id: "inter", nome: "Inter", codigo: "077", palavras: ["INTER", "BANCO INTER"] },
  { id: "bradesco", nome: "Bradesco", codigo: "237", palavras: ["BRADESCO", "BRADESCARD"] },
  { id: "bb", nome: "Banco do Brasil", codigo: "001", palavras: ["BANCO DO BRASIL", "OUROCARD", "BB"] },
  { id: "caixa", nome: "Caixa", codigo: "104", palavras: ["CAIXA"] },
  { id: "santander", nome: "Santander", codigo: "033", palavras: ["SANTANDER"] },
  { id: "c6", nome: "C6", codigo: "336", palavras: ["C6"] },
] as const;

export type IdBanco = (typeof BANCOS)[number]["id"];

/** "0260" ou "260" → Nubank. */
export function bancoPeloCodigo(codigo: string | undefined): string | undefined {
  if (!codigo) return undefined;
  const c = codigo.replace(/\D/g, "").replace(/^0+(?=\d{3}$)/, "").padStart(3, "0");
  return BANCOS.find((b) => b.codigo === c)?.nome;
}

/** O banco citado numa descrição já normalizada ("PAGAMENTO FATURA NUBANK" → Nubank). */
export function bancoNaDescricao(descricao: string): string | undefined {
  return BANCOS.find((b) => b.palavras.some((p) => new RegExp(`\\b${p}\\b`).test(descricao)))?.nome;
}
