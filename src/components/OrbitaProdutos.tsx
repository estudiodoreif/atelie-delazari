import type { ReactNode } from "react";

/** As 10 peças do anel, na ordem do Figma (topo → sentido horário). */
export const PECAS_DA_ORBITA = Array.from({ length: 10 }, (_, i) => `/images/o-${i + 1}.webp`);

/**
 * Anel de produtos girando em volta do conteúdo central.
 *
 * O raio e o tamanho das peças são medidos em `cqmin` sobre o próprio
 * container quadrado (classe `.orbita`), então o círculo sempre cabe na
 * caixa — não importa a viewport. Cada nível é 0x0 para que as rotações
 * girem em torno do ponto de órbita, e não do centro de uma caixa maior.
 */
export default function OrbitaProdutos({
  children,
  giro = "44s",
  prioridade = false,
  pecas,
}: {
  children: ReactNode;
  /** Duração de uma volta completa. */
  giro?: string;
  /** Carrega as imagens sem lazy (usado no preloader). */
  prioridade?: boolean;
  /** As peças do painel (Imagens do site); sem elas, as originais. */
  pecas?: string[];
}) {
  const PECAS = pecas?.length ? pecas : PECAS_DA_ORBITA;
  return (
    // No mobile o anel é maior que a tela de propósito: ele sangra nas
    // laterais (a seção tem overflow-hidden) e sobra mais espaço ao texto.
    <div className="orbita relative aspect-square w-[128vw] max-w-none shrink-0 sm:w-full sm:max-w-[min(94vw,960px)]">
      {/* Anel */}
      <div
        aria-hidden
        className="orbita-anel absolute inset-0"
        style={{ "--giro": giro } as React.CSSProperties}
      >
        {PECAS.map((src, i) => {
          const angulo = (360 / PECAS.length) * i - 90; // começa no topo
          return (
            <div
              key={`${src}-${i}`}
              className="absolute left-1/2 top-1/2 h-0 w-0"
              style={{
                transform: `rotate(${angulo}deg) translateX(var(--raio)) rotate(${-angulo}deg)`,
              }}
            >
              <div
                className="orbita-contra h-0 w-0"
                style={{ "--giro": giro } as React.CSSProperties}
              >
                <div
                  className="orbita-entrada h-0 w-0"
                  style={{ "--atraso": `${i * 0.12}s` } as React.CSSProperties}
                >
                  <img
                    src={src}
                    alt=""
                    loading={prioridade ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                    className="absolute max-w-none -translate-x-1/2 -translate-y-1/2 select-none object-contain"
                    style={{ width: "var(--peca)", height: "var(--peca)" }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Conteúdo central: limitado ao vão livre dentro do anel. */}
      <div className="absolute inset-0 grid place-items-center">
        <div className="w-[var(--texto)] text-center">{children}</div>
      </div>
    </div>
  );
}
