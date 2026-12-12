import "server-only";
import { requireUser } from "@/painel/auth";

// Planej's exigirUsuario, over the studio's sign-in: every read and write of Dinheiro starts here and is
// filtered by this id (Planej, stack, rule 7). Server actions call it first: they also answer a direct POST.

export async function exigirUsuario(): Promise<{ id: string; nome: string; email: string }> {
  const { user } = await requireUser();
  const nome = (user as { nome?: string | null }).nome || user.email.split("@")[0]; // o nome da conta, ou o começo do e-mail
  return { id: String(user.id), nome, email: user.email };
}
