"use server";

import { requireUser } from "./auth";
import { enderecoValido, type PaginaDeLinks } from "@/lib/links";

/** Salva a página de links (12/12/2026). Confere a sessão; recusa endereço que não leva a lugar nenhum. */
export async function salvarPaginaDeLinks(p: PaginaDeLinks): Promise<{ ok: boolean; erro?: string }> {
  const { payload, user } = await requireUser();
  const botoes = p.botoes.map((b) => ({ ...b, titulo: b.titulo.trim().slice(0, 80), url: b.url.trim() }));
  const ruim = botoes.find((b) => !b.titulo || !enderecoValido(b.url));
  if (ruim) return { ok: false, erro: ruim.titulo ? `O endereço de "${ruim.titulo}" não parece um link. Comece com https://` : "Todo botão precisa de um texto." };
  await payload.updateGlobal({
    slug: "links",
    data: {
      salva: true,
      foto: p.fotoId,
      nome: p.nome.trim().slice(0, 80),
      frase: p.frase.trim().slice(0, 200),
      mostrarInstagram: p.mostrarInstagram,
      mostrarWhatsapp: p.mostrarWhatsapp,
      mostrarFacebook: p.mostrarFacebook,
      botoes: botoes.map((b) => ({ titulo: b.titulo, url: b.url, imagem: b.imagemId, imagemFixa: b.imagemId ? "" : b.imagemFixa, ativo: b.ativo })),
    },
    overrideAccess: false,
    user,
  });
  return { ok: true };
}
