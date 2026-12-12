"use server";

import { refresh } from "next/cache";
import type { Resultado } from "./acoes";
import { lerBackup, restaurarBackup } from "./backup";
import { exigirUsuario } from "./sessao";

const LIMITE = 4 * 1024 * 1024;

/** Restaura um backup na conta logada, substituindo todos os dados financeiros dela (o login não muda). */
export async function restaurar(entrada: { conteudo: string }): Promise<Resultado<{ lancamentos: number }>> {
  const usuario = await exigirUsuario();
  if (typeof entrada.conteudo !== "string" || entrada.conteudo.length > LIMITE) return { ok: false, erro: "Arquivo grande demais para um backup." };
  const lido = lerBackup(entrada.conteudo);
  if (!lido.ok) return { ok: false, erro: lido.erro };
  await restaurarBackup(usuario.id, lido.backup);
  refresh();
  return { ok: true, dados: { lancamentos: lido.backup.lancamentos.length } };
}
