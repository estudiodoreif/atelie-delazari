"use server";

import { requireUser } from "./auth";

// A conta de quem está no painel (12/12/2026): o nome e a senha. Cada ação confere a sessão de novo e só
// mexe na própria conta.

export async function mudarNome(nome: string): Promise<{ ok: boolean; erro?: string }> {
  const { payload, user } = await requireUser();
  const limpo = nome.trim().slice(0, 80);
  if (!limpo) return { ok: false, erro: "Escreva um nome." };
  await payload.update({ collection: "usuarios", id: user.id, data: { nome: limpo }, overrideAccess: false, user });
  return { ok: true };
}

/**
 * Troca a senha pedindo a atual: confere com o mesmo login do painel (que tem a trava de tentativas erradas),
 * depois grava a nova. A sessão aberta continua valendo.
 */
export async function mudarSenha(atual: string, nova: string): Promise<{ ok: boolean; erro?: string }> {
  const { payload, user } = await requireUser();
  if (nova.length < 8) return { ok: false, erro: "A senha nova precisa de pelo menos 8 caracteres." };
  if (nova === atual) return { ok: false, erro: "A senha nova é igual à atual." };
  try {
    await payload.login({ collection: "usuarios", data: { email: user.email, password: atual } });
  } catch (e) {
    const travada = e instanceof Error && /locked/i.test(e.message);
    return { ok: false, erro: travada ? "Muitas tentativas. Espere alguns minutos e tente de novo." : "A senha atual não confere." };
  }
  await payload.update({ collection: "usuarios", id: user.id, data: { password: nova }, overrideAccess: false, user });
  return { ok: true };
}
