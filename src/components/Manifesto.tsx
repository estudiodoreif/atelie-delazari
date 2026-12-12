import OrbitaProdutos from "./OrbitaProdutos";

export default function Manifesto({ orbita }: { orbita?: string[] }) {
  return (
    <section id="sobre" className="w-full overflow-hidden bg-white">
      <div
        data-anim="escala"
        className="mx-auto flex w-full max-w-[1600px] items-center justify-center px-6 py-16 md:px-10 md:py-24 lg:px-16 lg:py-28"
      >
        <OrbitaProdutos pecas={orbita}>
          {/* Dois parágrafos, como no Figma: "que aguenta gerações" sempre
              começa em linha nova. Corpo e entrelinha são 6.7cqmin, que dá
              os 64px do protótipo na caixa de 960. */}
          <div className="font-condensed-light text-[length:var(--corpo)] leading-[1] tracking-[-2px] text-black">
            <p>
              <span className="font-condensed">Somos Delazari. </span>
              Madeira nobre, corte manual, acabamento
            </p>
            <p>que aguenta gerações</p>
          </div>
        </OrbitaProdutos>
      </div>
    </section>
  );
}
