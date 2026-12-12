/**
 * Tarefas do tour (P20): os formulários avisam quando a pessoa fez algo de verdade, e o tour escuta
 * para seguir para a próxima etapa. Evento do navegador, sem estado global.
 */
export type Tarefa = "despesa" | "provisao" | "simulacao";

const NOME = "financeiro:tarefa";

export function avisarTarefa(tarefa: Tarefa) {
  window.dispatchEvent(new CustomEvent<Tarefa>(NOME, { detail: tarefa }));
}

export function ouvirTarefa(aoFazer: (tarefa: Tarefa) => void): () => void {
  const ouvir = (e: Event) => aoFazer((e as CustomEvent<Tarefa>).detail);
  window.addEventListener(NOME, ouvir);
  return () => window.removeEventListener(NOME, ouvir);
}

/** O tour pede um exemplo fixo na dica do campo de frase do Início ("mercado 87,50"). */
const EXEMPLO_FRASE = "plani:exemplo-frase";

export function pedirExemploDaFrase(texto: string) {
  window.dispatchEvent(new CustomEvent<string>(EXEMPLO_FRASE, { detail: texto }));
}

export function ouvirExemploDaFrase(aoPedir: (texto: string) => void): () => void {
  const ouvir = (e: Event) => aoPedir((e as CustomEvent<string>).detail);
  window.addEventListener(EXEMPLO_FRASE, ouvir);
  return () => window.removeEventListener(EXEMPLO_FRASE, ouvir);
}

/** O tour pede ao Simular o exemplo "Celular, R$ 2.000 em 10x", que nunca é efetivado. */
const EXEMPLO_SIMULACAO = "plani:exemplo-simulacao";

export function pedirExemploDeSimulacao() {
  window.dispatchEvent(new Event(EXEMPLO_SIMULACAO));
}

export function ouvirExemploDeSimulacao(aoPedir: () => void): () => void {
  window.addEventListener(EXEMPLO_SIMULACAO, aoPedir);
  return () => window.removeEventListener(EXEMPLO_SIMULACAO, aoPedir);
}
