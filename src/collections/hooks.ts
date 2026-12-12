import { revalidatePath } from "next/cache";
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, GlobalAfterChangeHook } from "payload";

/**
 * Qualquer mudança no conteúdo da loja refaz a home (é uma página só): salvar no painel ou no /admin
 * aparece no site em segundos, sem build. Fora do Next (a carga inicial) não há cache de página e o
 * revalidatePath lança erro, o que pode ser ignorado.
 */
export function refazerSite() {
  try {
    revalidatePath("/", "layout");
  } catch {
    // Fora do Next.
  }
}

export const aoMudar: CollectionAfterChangeHook = ({ doc }) => {
  refazerSite();
  return doc;
};

export const aoApagar: CollectionAfterDeleteHook = ({ doc }) => {
  refazerSite();
  return doc;
};

export const aoMudarGlobal: GlobalAfterChangeHook = ({ doc }) => {
  refazerSite();
  return doc;
};
