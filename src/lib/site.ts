/**
 * O endereço público do site, para o sitemap e as imagens de compartilhamento. Na Vercel vem do domínio de
 * produção do projeto; NEXT_PUBLIC_SITE_URL ganha, para quando o ateliê tiver domínio próprio.
 */
export function enderecoDoSite() {
  const definido = process.env.NEXT_PUBLIC_SITE_URL;
  if (definido) return definido.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3300";
}
