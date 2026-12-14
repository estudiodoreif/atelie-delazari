/**
 * Avisos das ações do painel (14/12/2026). Em produção o Next esconde a mensagem de todo erro lançado numa ação
 * de servidor (vira o "Minified React error #441"), então um aviso para quem usa ("há 3 produtos nesta madeira")
 * volta como resposta, não como erro. A tela passa a promessa por `conferir`, que lança o aviso já do lado do
 * navegador, onde a mensagem chega inteira ao toast.
 */
export type Aviso = { aviso: string };

export const aviso = (texto: string): Aviso => ({ aviso: texto });

const ehAviso = (v: unknown): v is Aviso => typeof v === "object" && v !== null && "aviso" in v && typeof (v as Aviso).aviso === "string";

export async function conferir<T>(resposta: Promise<T | Aviso>): Promise<T> {
  const r = await resposta;
  if (ehAviso(r)) throw new Error(r.aviso);
  return r;
}

/** O que mostrar quando o erro veio do servidor sem mensagem (produção). */
export function textoDoErro(e: unknown, padrao: string) {
  const texto = e instanceof Error ? e.message : "";
  if (!texto || /Minified React error|Server Components render|digest/i.test(texto)) return padrao;
  return texto;
}
