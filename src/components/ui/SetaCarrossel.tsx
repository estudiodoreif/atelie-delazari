/** Seta redonda dos carrosséis — anda uma peça por vez. */
export default function SetaCarrossel({
  direcao,
  onClick,
  desabilitada,
}: {
  direcao: "anterior" | "proximo";
  onClick: () => void;
  desabilitada: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={desabilitada}
      aria-label={direcao === "anterior" ? "Peça anterior" : "Próxima peça"}
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#eaeaea] transition-[opacity,background-color,transform] duration-300 disabled:opacity-30 enabled:hover:scale-110 enabled:hover:bg-black/10"
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
        className={direcao === "proximo" ? "rotate-180" : undefined}
      >
        <path
          d="M13.8465 19.562L6 12.062L13.8465 4.56201L15 5.66463L8.30689 12.062L15 18.4594L13.8465 19.562Z"
          fill="black"
          fillOpacity="0.6"
        />
      </svg>
    </button>
  );
}
