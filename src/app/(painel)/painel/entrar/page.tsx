import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SignInForm from "@/painel/ui/SignInForm";
import { getSession, safeNext } from "@/painel/auth";
import { PAINEL } from "@/painel/painel.config";

export const metadata: Metadata = { title: "Entrar" };

type SignInPageProps = { searchParams: Promise<{ de?: string }> };

// A porta do painel, como a do studio: um cartão branco sobre o papel, o escudo, o nome e o formulário.
export default async function SignInPage({ searchParams }: SignInPageProps) {
  const next = safeNext((await searchParams).de);
  // Já logado (no painel ou no /admin): entra direto.
  if ((await getSession()).user) redirect(next);
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-[var(--app)] px-4 py-10 text-[var(--foreground)]">
      <div className="w-full max-w-[400px] rounded-[28px] bg-[var(--raised)] px-7 py-10 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_40px_rgba(0,0,0,0.08)] sm:px-10 sm:py-12">
        <img src={PAINEL.marca.logo} alt="" className="h-12 w-12 object-contain [[data-theme=dark]_&]:invert" />
        <h1 className="serif mt-6 text-[44px] uppercase leading-[1]">{PAINEL.marca.produto}</h1>
        <p className="mt-2 text-[15px] text-[var(--ink-soft)]">Produtos, pedidos, clientes e caixa.</p>
        <SignInForm next={next} />
      </div>
      <p className="mt-6 text-[13px] text-[var(--ink-soft)]">{PAINEL.marca.nome}</p>
    </main>
  );
}
