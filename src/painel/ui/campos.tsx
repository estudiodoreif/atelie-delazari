"use client";

import { useRef, useState, type ReactNode } from "react";
import Icon from "@/painel/ui/Icon";
import { useToast } from "@/painel/ui/Toasts";
import { enviarFoto } from "@/painel/acoes";
import { conferir, textoDoErro } from "@/painel/aviso";
import { reduzirParaEnviar } from "@/painel/fotos/reduzir";
import { centavosParaCampo, paraCentavos } from "@/painel/formato";

// Os campos dos formulários do painel (produto, configurações, madeiras). O studio edita tudo em linhas de
// propriedade (Properties.tsx); um cadastro de produto tem campos demais para isso, então aqui eles vêm
// empilhados num cartão, com rótulo em cima, no mesmo traço do resto (cantos de 10 px, fio fino).

export const INPUT =
  "h-10 w-full rounded-[10px] border border-[var(--line)] bg-[var(--raised)] px-3 text-[14px] outline-none transition-colors placeholder:text-[var(--placeholder)] focus:border-[var(--foreground)]";
export const TEXTAREA = `${INPUT} h-auto min-h-24 py-2.5 leading-relaxed`;

export function Campo({ label, dica, children, className = "" }: { label: string; dica?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className="text-[12.5px] font-medium text-[var(--ink-soft)]">{label}</span>
      {children}
      {dica ? <span className="text-[12px] leading-snug text-[var(--ink-faint)]">{dica}</span> : null}
    </label>
  );
}

export function Cartao({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <header className="mb-5 flex items-center justify-between gap-3">
        <h2 className="serif text-[22px] uppercase leading-none tracking-[0.02em]">{titulo}</h2>
        {acao}
      </header>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  );
}

/** Reais no campo, centavos no estado. */
export function CampoReais({ value, onChange, placeholder = "0,00" }: { value: number | null; onChange: (v: number | null) => void; placeholder?: string }) {
  const [texto, setTexto] = useState(centavosParaCampo(value));
  const [ultimo, setUltimo] = useState(value);
  if (value !== ultimo) {
    setUltimo(value);
    setTexto(centavosParaCampo(value));
  }
  return (
    <span className="relative flex items-center">
      <span className="pointer-events-none absolute left-3 text-[14px] text-[var(--ink-faint)]">R$</span>
      <input
        inputMode="decimal"
        value={texto}
        placeholder={placeholder}
        onChange={(e) => {
          setTexto(e.target.value);
          const c = paraCentavos(e.target.value);
          setUltimo(c);
          onChange(c);
        }}
        onBlur={() => setTexto(centavosParaCampo(value))}
        className={`${INPUT} pl-9 tabular-nums`}
      />
    </span>
  );
}

export function CampoNumero({ value, onChange, sufixo, min = 0 }: { value: number | null; onChange: (v: number | null) => void; sufixo?: string; min?: number }) {
  return (
    <span className="relative flex items-center">
      <input
        type="number"
        min={min}
        step="any"
        inputMode="decimal"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className={`${INPUT} tabular-nums ${sufixo ? "pr-12" : ""}`}
      />
      {sufixo ? <span className="pointer-events-none absolute right-3 text-[13px] text-[var(--ink-faint)]">{sufixo}</span> : null}
    </span>
  );
}

/** Um interruptor com o rótulo ao lado, para as opções sim ou não do cadastro. */
export function Opcao({ checked, onChange, label, dica }: { checked: boolean; onChange: (v: boolean) => void; label: string; dica?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-start gap-3 text-left">
      <span className={`relative mt-0.5 h-[22px] w-[38px] flex-none rounded-full transition-colors ${checked ? "bg-[var(--foreground)]" : "bg-[var(--pill-hover)]"}`}>
        <span className={`absolute left-0 top-[3px] size-4 rounded-full bg-[var(--background)] transition-transform ${checked ? "translate-x-[19px]" : "translate-x-[3px]"}`} />
      </span>
      <span className="flex flex-col">
        <span className="text-[14px]">{label}</span>
        {dica ? <span className="text-[12px] text-[var(--ink-faint)]">{dica}</span> : null}
      </span>
    </button>
  );
}

/**
 * Escolher uma foto: mostra a atual, sobe a nova na hora (vira um registro de mídia) e devolve o id.
 * `transparente` desenha o xadrez atrás, para ver se a foto do produto tem mesmo fundo transparente.
 */
export function CampoFoto({
  url,
  onChange,
  alt,
  transparente,
  proporcao = "aspect-square",
}: {
  url: string;
  onChange: (foto: { id: number; url: string } | null) => void;
  alt: string;
  transparente?: boolean;
  proporcao?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const toast = useToast();
  const escolher = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setEnviando(true);
    try {
      // Foto de celular (3 a 12 MB) desce para caber no envio; ver src/painel/fotos/reduzir.ts.
      const pronta = await reduzirParaEnviar(arquivo);
      const form = new FormData();
      form.set("arquivo", pronta);
      form.set("alt", alt);
      const foto = await conferir(enviarFoto(form));
      onChange(foto);
      if (transparente && !/png|webp/.test(arquivo.type)) toast({ text: "Essa foto é JPG: o fundo não vai ficar transparente no card." });
    } catch (e) {
      toast({ text: textoDoErro(e, "Não foi possível enviar a foto. Tente de novo."), tone: "error" });
    } finally {
      setEnviando(false);
      if (input.current) input.current.value = "";
    }
  };
  const xadrez = transparente
    ? "bg-[length:16px_16px] bg-[conic-gradient(var(--hover)_25%,var(--raised)_0_50%,var(--hover)_0_75%,var(--raised)_0)]"
    : "bg-[var(--panel)]";
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          escolher(e.dataTransfer.files[0]);
        }}
        className={`group relative flex ${proporcao} w-full items-center justify-center overflow-hidden rounded-[14px] border border-dashed border-[var(--line)] ${xadrez} transition-colors hover:border-[var(--foreground)]`}
      >
        {url ? (
          <img src={url} alt={alt} className={`size-full ${transparente ? "object-contain p-4" : "object-cover"}`} />
        ) : (
          <span className="flex flex-col items-center gap-1 text-[13px] text-[var(--ink-faint)]">
            <Icon name="photo_camera" className="size-7" />
            Escolher ou soltar a foto
          </span>
        )}
        {enviando ? <span className="absolute inset-0 flex items-center justify-center bg-[var(--raised)]/80 text-[13px]">Enviando…</span> : null}
      </button>
      <input ref={input} type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={(e) => escolher(e.target.files?.[0])} />
      {url ? (
        <span className="flex gap-3 text-[12.5px]">
          <button type="button" onClick={() => input.current?.click()} className="text-[var(--ink-soft)] underline underline-offset-2 hover:text-[var(--foreground)]">
            Trocar
          </button>
          <button type="button" onClick={() => onChange(null)} className="text-[var(--ink-soft)] underline underline-offset-2 hover:text-[var(--late)]">
            Tirar
          </button>
        </span>
      ) : null}
    </div>
  );
}
