"use server";

import config from "@payload-config";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createLocalReq, getPayload, logoutOperation } from "payload";
import { generatePayloadCookie } from "payload/shared";
import { SIGN_IN, getSession, safeNext } from "./auth";

export type SignInState = { error?: string; email?: string };

/**
 * Signs in with the admin's account and sets Payload's own session cookie, so /admin and /painel share
 * one sign-in. Payload's login keeps its protections (wrong-password lockout, sessions).
 */
export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Preencha e-mail e senha.", email };

  const payload = await getPayload({ config });
  let token: string | undefined;
  try {
    ({ token } = await payload.login({ collection: "usuarios", data: { email, password } }));
  } catch (error) {
    const locked = error instanceof Error && /locked/i.test(error.message);
    return {
      error: locked ? "Muitas tentativas. Espere alguns minutos e tente de novo." : "E-mail ou senha incorretos.",
      email,
    };
  }
  if (!token) return { error: "Não foi possível entrar.", email };

  const cookie = generatePayloadCookie({
    collectionAuthConfig: payload.collections.usuarios.config.auth,
    cookiePrefix: payload.config.cookiePrefix,
    token,
    returnCookieAsObject: true,
  });
  (await cookies()).set(cookie.name, cookie.value ?? "", {
    domain: cookie.domain,
    expires: cookie.expires ? new Date(cookie.expires) : undefined,
    httpOnly: true,
    path: cookie.path ?? "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  redirect(safeNext(form.get("next")));
}

/** Ends this session in Payload too (not just the cookie), then back to the sign-in page. */
export async function signOut() {
  const { payload, user } = await getSession();
  if (user) {
    try {
      const req = await createLocalReq({ user }, payload);
      await logoutOperation({ collection: payload.collections.usuarios, req });
    } catch {
      // The session may already be gone; the cookie is cleared below either way.
    }
  }
  (await cookies()).delete(`${payload.config.cookiePrefix}-token`);
  redirect(SIGN_IN);
}
