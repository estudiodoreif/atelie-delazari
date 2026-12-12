"use client";

import { useActionState } from "react";
import { signIn, type SignInState } from "@/painel/session-actions";

const LABEL = "text-[13px] font-medium text-[var(--ink-soft)]";
const FIELD =
  "mt-2 h-11 w-full rounded-[12px] bg-[var(--panel)] px-3.5 outline-none transition-colors focus:bg-[var(--background)] focus:outline focus:outline-1 focus:outline-[var(--foreground)]";

export default function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});
  return (
    <form action={action} className="mt-8 flex flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className={LABEL}>E-mail</span>
        <input name="email" type="email" autoComplete="username" required defaultValue={state.email} className={FIELD} />
      </label>
      <label className="block">
        <span className={LABEL}>Senha</span>
        <input name="password" type="password" autoComplete="current-password" required className={FIELD} />
      </label>
      {state.error ? (
        <p role="alert" className="text-[13px] text-[var(--late)]">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-1 h-11 rounded-full bg-[var(--foreground)] text-[14px] text-[var(--background)] transition-opacity hover:opacity-85 disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
