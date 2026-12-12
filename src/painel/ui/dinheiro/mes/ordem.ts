/** Ordena pela posição escolhida pelo usuário; quem não tem posição vem depois, na ordem em que chegou. */
export function ordenarPorEscolha<T extends { ordem?: number }>(lista: T[]): T[] {
  return lista
    .map((item, indice) => ({ item, indice }))
    .sort((a, b) => (a.item.ordem ?? Infinity) - (b.item.ordem ?? Infinity) || a.indice - b.indice)
    .map((x) => x.item);
}
