import config from "@payload-config";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPayload } from "payload";
import { cache } from "react";

export const SIGN_IN = "/painel/entrar";

/** The signed-in user, from the Payload session cookie (o mesmo login do /admin), or null. */
export const getSession = cache(async () => {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: await headers() });
  return { payload, user };
});

/**
 * Every studio page and server action starts here. Server actions are reachable by a direct POST, not
 * only through the studio's screens, so each one checks the session again rather than trusting the page.
 * Without a session it goes to the sign-in page.
 */
export async function requireUser() {
  const { payload, user } = await getSession();
  if (!user) redirect(SIGN_IN);
  return { payload, user };
}

/** Where to go after signing in: only somewhere inside the studio. */
export function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/painel") && !next.startsWith("//") ? next : "/painel";
}
