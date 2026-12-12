import { montarBackup } from "@/painel/dinheiro/dados/backup";
import { getSession } from "@/painel/auth";
import { dataDeHoje } from "@/painel/dinheiro/lib/formato";

/** Baixa o backup completo da conta logada (JSON). Restaurar fica em Dinheiro → Conta e dados. */
export async function GET() {
  const { user } = await getSession();
  if (!user) return new Response("Entre no painel para isso.", { status: 401 });
  const usuarioId = String(user.id);
  const backup = await montarBackup(usuarioId);
  return new Response(JSON.stringify(backup, null, 1), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="dinheiro-backup-${dataDeHoje()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
