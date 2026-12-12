import { ArrowDown, ArrowUp } from "@/painel/ui/dinheiro/simbolos";

/**
 * Setinha ao lado de um saldo: verde para cima quando ficou maior que o do mês anterior, vermelha para baixo quando
 * ficou menor; igual, nada. A direção já diz tudo sem a cor, e o leitor de tela ouve "subiu" ou "caiu".
 */
export function Tendencia({ atual, anterior, className = "" }: { atual: number; anterior: number; className?: string }) {
  if (atual === anterior) return null;
  const subiu = atual > anterior;
  const Icone = subiu ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex shrink-0 ${subiu ? "text-pago" : "text-negativo"} ${className}`}>
      <Icone aria-hidden className="size-3.5" strokeWidth={2.5} />
      <span className="sr-only">{subiu ? ", subiu em relação ao mês anterior" : ", caiu em relação ao mês anterior"}</span>
    </span>
  );
}
