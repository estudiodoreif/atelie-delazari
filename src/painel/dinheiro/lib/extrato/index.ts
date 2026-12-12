import { lerCsv } from "./csv";
import { decodificar, lerOfx, pareceOfx } from "./ofx";
import type { ErroDeLeitura, Extrato, Mapeamento, PedidoDeMapeamento } from "./tipos";

export { montarProposta } from "./proposta";
export { BANCOS, type IdBanco } from "./bancos";
export type * from "./tipos";

/** Um extrato de 90 dias tem bem menos que isso; acima, é outro arquivo. */
export const TAMANHO_MAXIMO = 5 * 1024 * 1024;

/**
 * Lê o arquivo que a pessoa escolheu: OFX (preferido) ou CSV. PDF e outros formatos voltam como erro de formato.
 * Tudo no aparelho; nada daqui vai para o servidor.
 */
export function lerExtrato(
  bytes: Uint8Array,
  mapeamento?: Mapeamento & { linhaDoCabecalho?: number; separador?: string },
): Extrato | PedidoDeMapeamento | ErroDeLeitura {
  if (bytes.byteLength > TAMANHO_MAXIMO) return { erro: "grande" };
  if (bytes.byteLength === 0) return { erro: "vazio" };
  // PDF, planilha do Excel (zip) e imagens: não são extrato em texto.
  const assinatura = new TextDecoder("latin1").decode(bytes.subarray(0, 4));
  if (assinatura.startsWith("%PDF") || assinatura.startsWith("PK") || /^\x89PNG|^\xff\xd8/.test(assinatura)) return { erro: "formato" };
  const texto = decodificar(bytes);
  if (pareceOfx(texto)) return lerOfx(texto);
  return lerCsv(texto, mapeamento);
}

export function ehErro(r: unknown): r is ErroDeLeitura {
  return typeof r === "object" && r !== null && "erro" in r;
}

export function ehPedidoDeMapeamento(r: unknown): r is PedidoDeMapeamento {
  return typeof r === "object" && r !== null && "pedido" in r;
}
