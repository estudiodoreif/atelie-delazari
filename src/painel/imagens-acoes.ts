"use server";

import { requireUser } from "./auth";
import { SECOES, type ImagensDoSite } from "@/lib/imagens";

/** Salva as imagens do site (12/12/2026). Seção igual às originais é gravada vazia: o site volta a elas. */
export async function salvarImagensDoSite(imagens: ImagensDoSite, originais: Partial<Record<keyof ImagensDoSite, boolean>>): Promise<{ ok: boolean; erro?: string }> {
  const { payload, user } = await requireUser();
  const data: Record<string, unknown> = {};
  for (const s of SECOES) {
    const lista = imagens[s.id].filter((i) => i.imagemId || i.fixa).slice(0, s.max);
    if (!originais[s.id] && lista.length < s.min) return { ok: false, erro: `${s.titulo}: pelo menos ${s.min}.` };
    data[s.id] = originais[s.id] ? [] : lista.map((i) => ({ imagem: i.imagemId, fixa: i.imagemId ? "" : i.fixa, alt: i.alt.slice(0, 160) }));
  }
  await payload.updateGlobal({ slug: "imagens", data, overrideAccess: false, user });
  return { ok: true };
}
