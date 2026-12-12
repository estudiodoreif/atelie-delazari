import { formatarReais } from "@/painel/dinheiro/lib/formato";

/**
 * Um valor grande em reais com os centavos menores e mais claros, como nos extratos da Payme
 * (docs/marca-planej.md, "Tipografia"). O leitor de tela ouve o valor inteiro.
 */
export function Dinheiro({ valor, className = "" }: { valor: number; className?: string }) {
  const texto = formatarReais(valor);
  const virgula = texto.lastIndexOf(",");
  if (virgula < 0) return <span className={`numero ${className}`}>{texto}</span>;
  return (
    <span className={`numero ${className}`} aria-label={texto}>
      <span aria-hidden>{texto.slice(0, virgula)}</span>
      <span aria-hidden className="centavos">
        {texto.slice(virgula)}
      </span>
    </span>
  );
}
