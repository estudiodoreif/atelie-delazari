/**
 * Conta de teste do painel, só no banco local: `npx payload run src/seed/usuario-teste.ts`.
 * Lê PAINEL_TESTE_EMAIL e PAINEL_TESTE_SENHA do .env. Cria a conta (papel estúdio) ou troca a senha.
 */
import config from "@payload-config";
import { getPayload } from "payload";

const email = process.env.PAINEL_TESTE_EMAIL;
const password = process.env.PAINEL_TESTE_SENHA;
if (!email || !password) throw new Error("Defina PAINEL_TESTE_EMAIL e PAINEL_TESTE_SENHA no .env.");
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Só contra banco local.");

const payload = await getPayload({ config });
const { docs } = await payload.find({ collection: "usuarios", where: { email: { equals: email } }, limit: 1 });
if (docs[0]) await payload.update({ collection: "usuarios", id: docs[0].id, data: { password } });
else await payload.create({ collection: "usuarios", data: { email, password, nome: "Teste", papel: "estudio" } });
console.log(`Conta de teste pronta: ${email}`);
process.exit(0);
