import { useSyncExternalStore } from "react";

const semAssinatura = () => () => {};

/**
 * Foco automático nos campos só com mouse (computador). No celular, focar um campo abre o teclado e
 * cobre a gaveta: lá o teclado só aparece quando a pessoa toca no campo.
 */
export function useFocoAutomatico(): boolean {
  return useSyncExternalStore(
    semAssinatura,
    () => window.matchMedia("(pointer: fine)").matches,
    () => false,
  );
}
