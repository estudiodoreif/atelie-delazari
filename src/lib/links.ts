// A página de links (12/12/2026): os tipos e a lista padrão, num módulo comum (o painel, no navegador, e o
// site, no servidor, usam os dois). A leitura do CMS fica em src/lib/links-cms.ts.

export type BotaoDeLink = {
  titulo: string;
  url: string;
  /** A imagem do cartão grande: a enviada pelo painel (id e endereço) ou uma das fotos do site. */
  imagemId: number | null;
  imagemUrl: string;
  imagemFixa: string;
  ativo: boolean;
};

export type PaginaDeLinks = {
  salva: boolean;
  fotoId: number | null;
  fotoUrl: string;
  nome: string;
  frase: string;
  mostrarInstagram: boolean;
  mostrarWhatsapp: boolean;
  mostrarFacebook: boolean;
  botoes: BotaoDeLink[];
};

const botao = (titulo: string, url: string, imagemFixa = ""): BotaoDeLink => ({ titulo, url, imagemId: null, imagemUrl: "", imagemFixa, ativo: true });

/**
 * A lista de partida: o que estava no Linktree do ateliê (linktr.ee/ateliedelazari, 12/12/2026), mais o site
 * novo em primeiro. O Instagram é o @atelie.delazari (lá apontava para outro perfil); Spotify e Strava são os de lá.
 */
export const LINKS_PADRAO: PaginaDeLinks = {
  salva: false,
  fotoId: null,
  fotoUrl: "",
  nome: "Atêlie Delazari",
  frase: "Peças únicas, feitas a mão em madeira nobre.",
  mostrarInstagram: true,
  mostrarWhatsapp: true,
  mostrarFacebook: false,
  botoes: [
    botao("Conheça as peças", "/", "/images/parallax-mesa.webp"),
    botao("Monte seu kit", "/#kit"),
    botao("Instagram", "https://www.instagram.com/atelie.delazari", "/images/g-2.webp"),
    botao("WhatsApp", "https://wa.me/5547991869689"),
    botao("Spotify", "https://open.spotify.com/user/carperkron"),
    botao("Strava", "https://strava.app.link/ryuMCFCJq3b"),
  ],
};

/** A imagem que o cartão mostra, ou nada (botão simples). */
export const imagemDoBotao = (b: Pick<BotaoDeLink, "imagemUrl" | "imagemFixa">) => b.imagemUrl || b.imagemFixa || "";

/** Só endereços que levam a algum lugar: http(s), wa.me, mailto, tel, ou uma página do próprio site. */
export function enderecoValido(url: string) {
  const u = url.trim();
  return /^(https?:\/\/|mailto:|tel:)/i.test(u) || (u.startsWith("/") && !u.startsWith("//"));
}
