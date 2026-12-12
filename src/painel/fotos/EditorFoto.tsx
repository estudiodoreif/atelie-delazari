"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/painel/ui/Icon";
import { BOTAO_CHEIO, BOTAO_VAZIO } from "@/painel/ui/Modal";
import { tirarFundo, type Progresso } from "./recorte";
import { AJUSTES_NEUTROS, LADO_MAIOR, carregarImagem, montar, novaTela, paraArquivo, telaDaImagem, type Ajustes } from "./tratar";

const PREVIA_MAX = 900;

function reduzir(c: HTMLCanvasElement, lado: number) {
  const escala = Math.min(1, lado / Math.max(c.width, c.height));
  if (escala === 1) return c;
  const s = novaTela(c.width * escala, c.height * escala);
  s.getContext("2d")!.drawImage(c, 0, 0, s.width, s.height);
  return s;
}

const TEXTO_PROGRESSO: Record<Progresso["etapa"], string> = {
  baixando: "Baixando o recorte inteligente (só na primeira vez)",
  preparando: "Preparando",
  recortando: "Tirando o fundo",
};

/**
 * Tratar fotos (12/12/2026): uma ferramenta à parte, solta do cadastro. Tirar o fundo, girar, endireitar e
 * acertar luz, contraste, cor e temperatura, vendo como fica no papel da marca; no fim, baixar ou mandar para o
 * celular, e enviar onde quiser (no cadastro da peça, nas imagens do site, no Instagram). Nada vai para o
 * servidor: o recorte roda no aparelho.
 */
export default function EditorFoto({ arquivo, aoTrocar }: { arquivo: File; aoTrocar: () => void }) {
  const origem = arquivo;
  const nome = arquivo.name.replace(/\.[a-z0-9]+$/i, "");
  const [base, setBase] = useState<HTMLCanvasElement | null>(null);
  const [recortada, setRecortada] = useState<HTMLCanvasElement | null>(null);
  const [usarRecorte, setUsarRecorte] = useState(true);
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES_NEUTROS);
  const [fundo, setFundo] = useState<"papel" | "xadrez">("papel");
  const [progresso, setProgresso] = useState<Progresso | null>(null);
  const [erro, setErro] = useState<string>();
  const [salvando, setSalvando] = useState(false);
  const [paraOSite, setParaOSite] = useState(true);
  const [medida, setMedida] = useState<string>("");
  const previa = useRef<HTMLCanvasElement>(null);

  // Abre a foto.
  useEffect(() => {
    let vivo = true;
    setBase(null);
    setRecortada(null);
    setAjustes(AJUSTES_NEUTROS);
    setErro(undefined);
    carregarImagem(origem)
      .then((img) => vivo && setBase(telaDaImagem(img)))
      .catch((e) => vivo && setErro(e instanceof Error ? e.message : "Não deu para abrir a foto."));
    return () => {
      vivo = false;
    };
  }, [origem]);

  const atual = recortada && usarRecorte ? recortada : base;

  // A prévia, numa versão menor (rápida ao mexer nos controles).
  const pequena = useRef<{ de: HTMLCanvasElement | null; c: HTMLCanvasElement | null }>({ de: null, c: null });
  useEffect(() => {
    if (!atual || !previa.current) return;
    const quadro = requestAnimationFrame(() => {
      if (pequena.current.de !== atual) pequena.current = { de: atual, c: reduzir(atual, PREVIA_MAX) };
      const pronta = montar(pequena.current.c!, ajustes, { recortada: atual === recortada });
      const tela = previa.current!;
      tela.width = pronta.width;
      tela.height = pronta.height;
      tela.getContext("2d")!.drawImage(pronta, 0, 0);
      const escala = Math.min(1, (paraOSite ? LADO_MAIOR : Infinity) / Math.max(pronta.width * (atual.width / pequena.current.c!.width), pronta.height * (atual.height / pequena.current.c!.height)));
      const w = Math.round(pronta.width * (atual.width / pequena.current.c!.width) * escala);
      const h = Math.round(pronta.height * (atual.height / pequena.current.c!.height) * escala);
      setMedida(`${w} × ${h} px`);
    });
    return () => cancelAnimationFrame(quadro);
  }, [atual, ajustes, recortada, paraOSite]);

  const recortar = async () => {
    if (!base) return;
    setErro(undefined);
    setProgresso({ etapa: "preparando" });
    try {
      const c = await tirarFundo(base, setProgresso);
      setRecortada(c);
      setUsarRecorte(true);
    } catch (e) {
      console.error(e);
      setErro("Não deu para tirar o fundo neste navegador. Tente no computador, no Chrome, ou envie a foto já recortada.");
    } finally {
      setProgresso(null);
    }
  };

  // O arquivo final, no tamanho escolhido.
  const gerar = async () => {
    const semFundo = atual === recortada;
    const pronta = montar(atual!, ajustes, { recortada: semFundo, lado: paraOSite ? LADO_MAIOR : Infinity });
    return paraArquivo(pronta, arquivo.name, { transparente: semFundo });
  };

  const baixar = async () => {
    if (!atual) return;
    setSalvando(true);
    setErro(undefined);
    try {
      const pronto = await gerar();
      const url = URL.createObjectURL(pronto);
      const a = document.createElement("a");
      a.href = url;
      a.download = pronto.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para gerar a foto.");
    } finally {
      setSalvando(false);
    }
  };

  // No celular: a folha de compartilhar, que tem "Salvar imagem" (vai para as Fotos) e os apps.
  const [podeCompartilhar, setPodeCompartilhar] = useState(false);
  useEffect(() => {
    const teste = new File([new Blob()], "x.png", { type: "image/png" });
    setPodeCompartilhar(typeof navigator.canShare === "function" && navigator.canShare({ files: [teste] }) && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
  }, []);
  const compartilhar = async () => {
    if (!atual) return;
    setSalvando(true);
    setErro(undefined);
    try {
      await navigator.share({ files: [await gerar()] });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setErro("Não deu para compartilhar. Tente Baixar.");
    } finally {
      setSalvando(false);
    }
  };

  const mexer = (k: keyof Ajustes, v: number) => setAjustes((a) => ({ ...a, [k]: v }));
  const ocupado = Boolean(progresso) || salvando;

  return (
    <div className="rounded-[16px] border border-[var(--line)] bg-[var(--raised)] p-4 sm:p-5">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_280px]">
        <div>
          <div
            className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-[14px] border border-[var(--line)] ${
              fundo === "papel" ? "bg-[#f7f6f4]" : "bg-[length:16px_16px] bg-[conic-gradient(#ececec_25%,#fff_0_50%,#ececec_0_75%,#fff_0)]"
            }`}
          >
            {atual ? <canvas ref={previa} className="max-h-[88%] max-w-[88%] object-contain" aria-label={`Prévia de ${nome}`} /> : <span className="text-[13px] text-[var(--ink-faint)]">{erro ?? "Abrindo a foto…"}</span>}
            {progresso ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/75 backdrop-blur-[2px]" aria-live="polite">
                <span className="size-6 animate-spin rounded-full border-2 border-[var(--foreground)] border-t-transparent" />
                <span className="text-[13.5px] font-medium text-[#141311]">
                  {TEXTO_PROGRESSO[progresso.etapa]}
                  {progresso.porcento != null ? ` · ${progresso.porcento}%` : "…"}
                </span>
              </div>
            ) : null}
          </div>
          <div className="mt-2 flex items-center justify-between text-[12.5px] text-[var(--ink-faint)]">
            <span>{medida ? `Fica com ${medida}${recortada && usarRecorte ? ", fundo transparente" : ""}` : ""}</span>
            <span className="flex gap-1">
              {(["papel", "xadrez"] as const).map((f) => (
                <button key={f} type="button" onClick={() => setFundo(f)} className={`rounded-full px-2.5 py-0.5 ${fundo === f ? "bg-[var(--pill)] text-[var(--foreground)]" : "hover:text-[var(--foreground)]"}`}>
                  {f === "papel" ? "Como no site" : "Transparência"}
                </button>
              ))}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <section>
            <h3 className="text-[13px] font-semibold">Fundo</h3>
            {recortada ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => setUsarRecorte(true)} className={`${usarRecorte ? BOTAO_CHEIO : BOTAO_VAZIO} flex-1`}>
                  Sem fundo
                </button>
                <button type="button" onClick={() => setUsarRecorte(false)} className={`${!usarRecorte ? BOTAO_CHEIO : BOTAO_VAZIO} flex-1`}>
                  Com o fundo
                </button>
              </div>
            ) : (
              <>
                <button type="button" onClick={recortar} disabled={!base || ocupado} className={`${BOTAO_CHEIO} mt-2 w-full`}>
                  Tirar o fundo
                </button>
                <p className="mt-1.5 text-[12px] leading-snug text-[var(--ink-faint)]">
                  Feito aqui no aparelho; a foto não vai para nenhum serviço. A primeira vez demora mais: o navegador baixa o recorte e guarda.
                </p>
              </>
            )}
          </section>

          <section>
            <h3 className="text-[13px] font-semibold">Girar e endireitar</h3>
            <div className="mt-2 flex gap-2">
              <button type="button" className={BOTAO_VAZIO} onClick={() => mexer("quartos", ((ajustes.quartos + 3) % 4) as Ajustes["quartos"])} aria-label="Girar para a esquerda">
                <Icon name="history" className="size-4" /> Esquerda
              </button>
              <button type="button" className={BOTAO_VAZIO} onClick={() => mexer("quartos", ((ajustes.quartos + 1) % 4) as Ajustes["quartos"])} aria-label="Girar para a direita">
                <Icon name="repeat" className="size-4" /> Direita
              </button>
            </div>
            <Regua rotulo="Endireitar" valor={ajustes.angulo} min={-15} max={15} passo={0.5} sufixo="°" aoMudar={(v) => mexer("angulo", v)} />
          </section>

          <section>
            <h3 className="text-[13px] font-semibold">Luz e cor</h3>
            <Regua rotulo="Luz" valor={ajustes.luz} aoMudar={(v) => mexer("luz", v)} />
            <Regua rotulo="Contraste" valor={ajustes.contraste} aoMudar={(v) => mexer("contraste", v)} />
            <Regua rotulo="Cor" valor={ajustes.cor} aoMudar={(v) => mexer("cor", v)} />
            <Regua rotulo="Temperatura" valor={ajustes.temperatura} aoMudar={(v) => mexer("temperatura", v)} dica="Para a esquerda, mais fria; para a direita, mais quente, como a madeira." />
            <button type="button" onClick={() => setAjustes(AJUSTES_NEUTROS)} className="mt-2 text-[12.5px] text-[var(--ink-soft)] underline underline-offset-4">
              Voltar ao original
            </button>
          </section>

          {erro && atual ? <p className="text-[13px] text-[var(--late)]">{erro}</p> : null}
        </div>
      </div>

      <div className="mt-5 flex flex-col-reverse gap-2 border-t border-[var(--line)] pt-4 sm:flex-row sm:items-center">
        <button type="button" className={BOTAO_VAZIO} onClick={aoTrocar} disabled={ocupado}>
          Outra foto
        </button>
        <span className="flex gap-1 text-[12.5px] sm:ml-auto" role="group" aria-label="Tamanho">
          {([true, false] as const).map((site) => (
            <button
              key={String(site)}
              type="button"
              onClick={() => setParaOSite(site)}
              className={`rounded-full px-2.5 py-1 ${paraOSite === site ? "bg-[var(--pill)] text-[var(--foreground)]" : "text-[var(--ink-faint)] hover:text-[var(--foreground)]"}`}
            >
              {site ? "Para o site (900 px)" : "Tamanho original"}
            </button>
          ))}
        </span>
        {podeCompartilhar ? (
          <button type="button" className={BOTAO_VAZIO} onClick={compartilhar} disabled={!atual || ocupado}>
            Salvar no celular
          </button>
        ) : null}
        <button type="button" className={BOTAO_CHEIO} onClick={baixar} disabled={!atual || ocupado}>
          <Icon name="download" className="size-4" /> {salvando ? "Gerando…" : "Baixar"}
        </button>
      </div>
    </div>
  );
}

function Regua({
  rotulo,
  valor,
  aoMudar,
  min = -100,
  max = 100,
  passo = 1,
  sufixo = "",
  dica,
}: {
  rotulo: string;
  valor: number;
  aoMudar: (v: number) => void;
  min?: number;
  max?: number;
  passo?: number;
  sufixo?: string;
  dica?: string;
}) {
  return (
    <label className="mt-2.5 block">
      <span className="flex items-center justify-between text-[12.5px]">
        <span>{rotulo}</span>
        <span className="tabular-nums text-[var(--ink-faint)]">
          {valor > 0 ? "+" : ""}
          {valor.toLocaleString("pt-BR")}
          {sufixo}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={passo}
        value={valor}
        onChange={(e) => aoMudar(Number(e.target.value))}
        onDoubleClick={() => aoMudar(0)}
        className="mt-1 w-full accent-[var(--foreground)]"
        title={dica ?? "Toque duas vezes para zerar"}
      />
    </label>
  );
}
