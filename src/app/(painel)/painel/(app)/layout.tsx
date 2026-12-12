import { cookies } from "next/headers";
import type { ReactNode } from "react";
import Shell from "@/painel/ui/Shell";
import { SIDEBAR_COOKIE, THEME_COOKIE } from "@/painel/ui/sidebar";
import { requireUser } from "@/painel/auth";
import { getResumo } from "@/painel/dados";
import Guia from "@/painel/guia/Guia";
import type { Guia as EstadoGuia } from "@/painel/guia/conteudo";

// Toda tela do painel, menos a de entrar: confere a sessão (cada página e ação confere de novo) e emoldura
// a tela com a barra lateral, recolhida ou não como foi deixada. O guia (boas-vindas e dicas) vem junto.
export default async function PainelLayout({ children }: { children: ReactNode }) {
  const { user } = await requireUser();
  const [jar, summary] = await Promise.all([cookies(), getResumo()]);
  return (
    <Shell
      email={user.email}
      nome={(user as { nome?: string | null }).nome ?? ""}
      collapsed={jar.get(SIDEBAR_COOKIE)?.value === "closed"}
      theme={jar.get(THEME_COOKIE)?.value === "dark" ? "dark" : "light"}
      summary={summary}
    >
      {children}
      <Guia inicial={((user as { guia?: EstadoGuia | null }).guia ?? {}) as EstadoGuia} />
    </Shell>
  );
}
