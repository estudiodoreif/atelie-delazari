import { ChevronDown, type Simbolo } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

// Componentes básicos do Planej: cápsulas, cantos generosos e sombra no lugar do contorno.

type Variante = "principal" | "secundario" | "perigo";

// Botões (v4, 09/12/2026): cantos de 10 px, como no resto do studio; tinta com texto branco (principal), branco com
// borda fina (secundário, também para Voltar e Cancelar) e vermelho (perigo, só na confirmação). Nenhum botão é só texto sublinhado: parece link e confunde quando
// há várias ações juntas (pedido de 09/10/2026). Ações pequenas de um item usam o BotaoAcao.
const estilos: Record<Variante, string> = {
  principal: "rounded-[10px] bg-tinta text-papel font-semibold hover:opacity-85 disabled:bg-nevoa disabled:text-cinza disabled:opacity-100",
  secundario: "rounded-[10px] bg-papel text-tinta ring-1 ring-linha hover:bg-nevoa disabled:text-cinza disabled:hover:bg-papel",
  /** Ações sem desfazer (excluir, cancelar parcelas). */
  perigo: "rounded-[10px] bg-negativo text-white font-semibold hover:brightness-95 disabled:bg-nevoa disabled:text-cinza",
};

const base = "inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 active:scale-[0.98] disabled:cursor-not-allowed";

/**
 * Altura, espaçamento e tamanho de texto padrão, só quando o className não traz os seus.
 * Duas classes do mesmo tipo (px-5 e px-2) concorrem, e a que vence depende da ordem no CSS, não da intenção.
 */
function medidas(className: string): string {
  return [
    /(^|\s)min-h-/.test(className) ? "" : "min-h-12",
    /(^|\s)(px|pl|pr)-/.test(className) ? "" : "px-5",
    /(^|\s)text-(xs|sm|base|lg|xl|\[\d)/.test(className) ? "" : "text-[0.9375rem]",
  ].join(" ");
}

export function Botao({
  variante = "principal",
  carregando = false,
  className = "",
  children,
  disabled,
  ...props
}: ComponentProps<"button"> & { variante?: Variante; carregando?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      className={`${base} ${medidas(className)} ${estilos[variante]} ${className}`}
    >
      {carregando ? <Pontos /> : null}
      {children}
    </button>
  );
}

export function BotaoLink({
  variante = "secundario",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link {...props} className={`${base} ${medidas(className)} ${estilos[variante]} ${className}`} />;
}

/**
 * Ação de um item (Editar, Lançar, Excluir, Reabrir): pequena, com contorno fino e ícone, para nunca parecer um link.
 * `perigo` é para o que apaga; o vermelho cheio fica só na confirmação. Com `rotuloCurto`, o texto some no celular
 * e fica só o ícone (o nome continua para leitores de tela). `pequeno` é para dentro de uma célula de tabela.
 */
export function BotaoAcao({
  icone: Icone,
  perigo = false,
  carregando = false,
  rotuloCurto = false,
  pequeno = false,
  className = "",
  children,
  disabled,
  ...props
}: ComponentProps<"button"> & { icone?: Simbolo; perigo?: boolean; carregando?: boolean; rotuloCurto?: boolean; pequeno?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[8px] bg-papel font-medium shadow-[0_0_0_1px_var(--linha)] transition-colors duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:text-cinza disabled:hover:bg-papel ${pequeno ? "min-h-7 min-w-7 px-1.5 text-xs" : `min-h-9 min-w-9 text-sm ${rotuloCurto ? "px-2 md:px-3" : "px-3"}`} ${perigo ? "text-negativo hover:bg-negativo-fundo" : "text-tinta hover:bg-verde-claro"} ${className}`}
    >
      {carregando ? <Pontos /> : Icone ? <Icone aria-hidden className="size-4 shrink-0" strokeWidth={2} /> : null}
      {rotuloCurto ? <span className="max-md:sr-only">{children}</span> : children}
    </button>
  );
}

/** Indicador de carregamento discreto (E03). */
function Pontos() {
  return (
    <span aria-hidden className="inline-flex gap-0.5">
      <span className="size-1 animate-pulse rounded-full bg-current" />
      <span className="size-1 animate-pulse rounded-full bg-current [animation-delay:150ms]" />
      <span className="size-1 animate-pulse rounded-full bg-current [animation-delay:300ms]" />
    </span>
  );
}

// Campo reto com contorno fino; o foco escurece o contorno e o erro o deixa vermelho e mais grosso.
/** O visual de todo campo de texto (exportado para campos montados à parte, como o CDI da simulação). */
export const campoBase =
  "block w-full min-h-12 rounded-[var(--raio)] border border-campo bg-papel px-4 text-base text-tinta placeholder:text-cinza hover:border-tinta focus:border-tinta aria-[invalid=true]:border-2 aria-[invalid=true]:border-negativo";

/** Campo com rótulo, dica e erro junto ao campo, em texto (E06). */
export function Campo({
  rotulo,
  erro,
  dica,
  id,
  numerico = false,
  className = "",
  ...props
}: ComponentProps<"input"> & { rotulo: string; erro?: string; dica?: string; id: string; numerico?: boolean }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {rotulo}
      </label>
      <input
        id={id}
        {...props}
        aria-invalid={erro ? true : undefined}
        aria-describedby={[erro && `${id}-erro`, dica && `${id}-dica`].filter(Boolean).join(" ") || undefined}
        className={`${campoBase} ${numerico ? "numero text-right" : ""}`}
      />
      {dica && !erro ? (
        <p id={`${id}-dica`} className="mt-1 text-sm text-cinza">
          {dica}
        </p>
      ) : null}
      <MensagemDeErro id={`${id}-erro`} erro={erro} />
    </div>
  );
}

export function Selecao({
  rotulo,
  erro,
  id,
  className = "",
  children,
  ...props
}: ComponentProps<"select"> & { rotulo: string; erro?: string; id: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {rotulo}
      </label>
      <div className="relative">
        <select
          id={id}
          {...props}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${id}-erro` : undefined}
          className={`${campoBase} appearance-none pr-9`}
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
      </div>
      <MensagemDeErro id={`${id}-erro`} erro={erro} />
    </div>
  );
}

/**
 * Campo de valor com máscara, como nos apps de banco: a pessoa digita só números e o campo
 * forma "1.234,56" sozinho, preenchendo da direita (centavos) para a esquerda. Backspace apaga o último dígito.
 * Com `permitirNegativo`, digitar "-" troca o sinal.
 */
export function CampoDinheiro({
  rotulo,
  valor,
  aoMudar,
  erro,
  dica,
  id,
  permitirNegativo = false,
  grande = false,
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  rotulo: string;
  valor: number | null;
  aoMudar: (centavos: number | null) => void;
  erro?: string;
  dica?: string;
  id: string;
  permitirNegativo?: boolean;
  /** O valor principal de um formulário (Lançar): grande e no centro, como no protótipo. */
  grande?: boolean;
}) {
  const texto = valor === null ? "" : formatarCampoDinheiro(valor);
  const aoDigitar = (bruto: string) => {
    const digitos = bruto.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13);
    if (!digitos) return aoMudar(null);
    const negativo = permitirNegativo && bruto.includes("-");
    const centavos = Number(digitos);
    aoMudar(negativo ? -centavos : centavos);
  };
  if (grande) {
    return (
      <div className={`text-center ${className}`}>
        <label htmlFor={id} className="block text-sm font-medium text-cinza">
          {rotulo.replace(" (R$)", "")}
        </label>
        <div className="mt-1 flex items-baseline justify-center gap-1.5">
          <span aria-hidden className="text-xl font-semibold text-cinza">
            R$
          </span>
          <input
            {...props}
            id={id}
            type="text"
            inputMode={permitirNegativo ? "text" : "numeric"}
            autoComplete="off"
            placeholder="0,00"
            value={texto}
            aria-invalid={erro ? true : undefined}
            aria-describedby={[erro && `${id}-erro`, dica && `${id}-dica`].filter(Boolean).join(" ") || undefined}
            onChange={(e) => aoDigitar(e.target.value)}
            onFocus={(e) => {
              const alvo = e.currentTarget;
              requestAnimationFrame(() => alvo.select());
            }}
            style={{ width: `${Math.max(4, texto.length || 4) + 0.5}ch` }}
            className="numero titulo min-w-0 border-b-2 border-transparent bg-transparent pb-1 text-center text-[2.75rem] leading-none text-tinta outline-none placeholder:text-cinza-claro focus:border-verde aria-[invalid=true]:border-negativo"
          />
        </div>
        {dica && !erro ? (
          <p id={`${id}-dica`} className="mt-1 text-sm text-cinza">
            {dica}
          </p>
        ) : null}
        <MensagemDeErro id={`${id}-erro`} erro={erro} />
      </div>
    );
  }
  return (
    <Campo
      {...props}
      id={id}
      rotulo={rotulo}
      erro={erro}
      dica={dica}
      className={className}
      numerico
      type="text"
      inputMode={permitirNegativo ? "text" : "numeric"}
      autoComplete="off"
      placeholder="0,00"
      value={texto}
      onChange={(e) => aoDigitar(e.target.value)}
      // Ao entrar no campo, seleciona tudo: o primeiro dígito substitui o valor antigo, os seguintes vão se somando.
      onFocus={(e) => {
        const alvo = e.currentTarget;
        requestAnimationFrame(() => alvo.select());
      }}
    />
  );
}

function formatarCampoDinheiro(centavos: number): string {
  const absoluto = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(centavos) / 100);
  return centavos < 0 ? `-${absoluto}` : absoluto;
}

function MensagemDeErro({ id, erro }: { id: string; erro?: string }) {
  if (!erro) return null;
  return (
    <p id={id} className="mt-1 flex items-start gap-1.5 text-sm font-medium text-negativo">
      <span aria-hidden className="mt-[0.4rem] inline-block size-1.5 shrink-0 rounded-full bg-negativo" />
      {erro}
    </p>
  );
}

/** Um grupo de opções exclusivas que parece um seletor segmentado. Usa rádios de verdade, para teclado e leitor de tela. */
export function Segmentado<T extends string>({
  nome,
  legenda,
  opcoes,
  valor,
  aoMudar,
  esconderLegenda = false,
}: {
  nome: string;
  legenda: string;
  opcoes: { valor: T; rotulo: ReactNode }[];
  valor: T;
  aoMudar: (v: T) => void;
  esconderLegenda?: boolean;
}) {
  return (
    <fieldset>
      <legend className={esconderLegenda ? "sr-only" : "mb-1 text-sm font-medium"}>{legenda}</legend>
      <div className="inline-flex rounded-[12px] bg-nevoa p-1">
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className="relative flex min-h-9 cursor-pointer items-center rounded-[10px] px-3.5 whitespace-nowrap text-sm font-medium transition-colors hover:text-tinta has-[:checked]:bg-papel has-[:checked]:shadow-cartao has-[:checked]:font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"
          >
            <input
              type="radio"
              name={nome}
              value={o.valor}
              checked={valor === o.valor}
              onChange={() => aoMudar(o.valor)}
              className="sr-only"
            />
            {o.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
