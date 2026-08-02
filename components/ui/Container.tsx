import type { ReactNode } from "react";

/**
 * Limita o conteúdo de cada seção a 1600px e aplica o padding lateral
 * responsivo padrão do site (64px no desktop, como no Figma).
 */
export default function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mx-auto w-full max-w-[1600px] px-6 md:px-10 lg:px-16 ${className}`}
    >
      {children}
    </div>
  );
}
