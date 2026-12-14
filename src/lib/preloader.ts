/**
 * Ponte entre o preloader e as animações de entrada da hero.
 *
 * A hero está visível desde o primeiro quadro, então a animação dela dispararia
 * atrás da tela de carregamento e o usuário nunca a veria. Quem entra por aqui
 * espera o preloader sair — ou roda na hora, se ele já saiu.
 */

let pronto = false;
const inscritos = new Set<() => void>();

/** Chamado pelo preloader assim que ele começa a sair de cena. */
export function marcarPronto() {
  if (pronto) return;
  pronto = true;
  inscritos.forEach((fn) => fn());
  inscritos.clear();
}

/** Registra `fn` para rodar quando a página estiver liberada. Devolve o cancelamento. */
export function aoLiberar(fn: () => void) {
  if (pronto) {
    fn();
    return () => {};
  }
  inscritos.add(fn);
  return () => inscritos.delete(fn);
}

/** No localStorage: o preloader já apareceu neste navegador. Mudar o valor da chave faz todos verem de novo. */
export const CHAVE_PRELOADER = "delazari:preloader:v1";

let navegouNoSite = false;
/** A persiana avisa: a página veio de um link do próprio site, não de uma entrada nova. */
export function marcarNavegacaoInterna() {
  navegouNoSite = true;
}

/** Já viu neste navegador, ou chegou à home vindo de outra página do site: sem preloader. */
export function preloaderJaVisto() {
  if (navegouNoSite) return true;
  try {
    return Boolean(localStorage.getItem(CHAVE_PRELOADER));
  } catch {
    return false;
  }
}

export function marcarPreloaderVisto() {
  try {
    localStorage.setItem(CHAVE_PRELOADER, "1");
  } catch {}
}
