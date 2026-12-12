import { redirect } from "next/navigation";

// O Caixa virou parte das Finanças em 12/12/2026 (o ateliê e a casa num lugar só). Quem tinha o endereço salvo
// chega aos recebimentos do ateliê.
export default function CaixaPage() {
  redirect("/painel/dinheiro/pj");
}
