import { bancoPeloCodigo } from "./bancos";
import { centavosDoTexto, dataDoTexto } from "./numeros";
import type { ErroDeLeitura, Extrato, Transacao } from "./tipos";

/**
 * Lê um OFX 1.x (SGML, tags sem fechamento) ou 2.x (XML). A codificação vem do cabeçalho (CHARSET:1252 é o comum
 * nos bancos brasileiros); sem cabeçalho, tenta UTF-8 e cai para Windows-1252 se aparecer caractere inválido.
 */
export function decodificar(bytes: Uint8Array): string {
  const inicio = new TextDecoder("latin1").decode(bytes.subarray(0, 600));
  const charset = /CHARSET:\s*(\S+)/i.exec(inicio)?.[1] ?? /encoding="([^"]+)"/i.exec(inicio)?.[1];
  if (charset && /1252|8859|latin/i.test(charset)) return new TextDecoder("windows-1252").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function pareceOfx(texto: string): boolean {
  return /OFXHEADER|<OFX>/i.test(texto.slice(0, 2000));
}

/** O conteúdo de uma tag, com ou sem fechamento: <TRNAMT>-12.34 ou <TRNAMT>-12.34</TRNAMT>. */
function campo(bloco: string, tag: string): string | undefined {
  const m = new RegExp(`<${tag}>([^<\\r\\n]*)`, "i").exec(bloco);
  return m ? m[1].trim() : undefined;
}

function desfazerEntidades(t: string): string {
  return t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&quot;/g, '"');
}

export function lerOfx(texto: string): Extrato | ErroDeLeitura {
  if (!pareceOfx(texto)) return { erro: "formato" };
  const transacoes: Transacao[] = [];
  for (const m of texto.matchAll(/<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi)) {
    const bloco = m[1];
    const data = dataDoTexto(campo(bloco, "DTPOSTED") ?? "");
    const valor = centavosDoTexto(campo(bloco, "TRNAMT") ?? "", campo(bloco, "TRNAMT")?.includes(",") ? "," : ".");
    const descricao = desfazerEntidades(campo(bloco, "MEMO") || campo(bloco, "NAME") || "").trim();
    if (!data || valor === null) continue;
    transacoes.push({ data, descricao, valor });
  }
  if (!transacoes.length) return { erro: "vazio" };
  const saldoBloco = /<LEDGERBAL>([\s\S]*?)(?=<\/LEDGERBAL>|<AVAILBAL>|<\/STMTRS>)/i.exec(texto)?.[1];
  const saldoValor = saldoBloco ? centavosDoTexto(campo(saldoBloco, "BALAMT") ?? "", ".") : null;
  const saldoData = saldoBloco ? dataDoTexto(campo(saldoBloco, "DTASOF") ?? "") : null;
  transacoes.sort((a, b) => a.data.localeCompare(b.data));
  return {
    formato: "ofx",
    banco: bancoPeloCodigo(campo(texto, "BANKID")),
    transacoes,
    saldo: saldoValor !== null ? { valor: saldoValor, data: saldoData ?? transacoes.at(-1)!.data } : undefined,
  };
}
