"use client";

import { useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { CampoFoto } from "@/painel/ui/campos";
import { BOTAO_CHEIO, BOTAO_VAZIO } from "@/painel/ui/Modal";
import { salvarImagensDoSite } from "@/painel/imagens-acoes";
import { IMAGENS_PADRAO, MOLDES_DA_GALERIA, SECOES, srcDa, type ImagemDoSite, type ImagensDoSite, type SecaoId } from "@/lib/imagens";

const iguaisAsOriginais = (id: SecaoId, lista: ImagemDoSite[]) =>
  lista.length === IMAGENS_PADRAO[id].length && lista.every((i, n) => !i.imagemId && i.fixa === IMAGENS_PADRAO[id][n].fixa);

/**
 * Imagens do site (12/12/2026): as fotos do topo, da faixa, da órbita e da galeria, trocadas aqui. Cada espaço
 * mostra a foto atual; uma seção pode voltar às fotos originais. Logos e elementos gráficos não entram.
 */
export default function ImagensTela({ inicial }: { inicial: ImagensDoSite }) {
  const toast = useToast();
  const [imagens, setImagens] = useState(inicial);
  const [mudou, setMudou] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const mudar = (id: SecaoId, lista: ImagemDoSite[]) => {
    setImagens((x) => ({ ...x, [id]: lista }));
    setMudou(true);
  };

  const salvar = async () => {
    setSalvando(true);
    const originais = Object.fromEntries(SECOES.map((s) => [s.id, iguaisAsOriginais(s.id, imagens[s.id])]));
    const r = await salvarImagensDoSite(imagens, originais).catch(() => ({ ok: false, erro: "Não foi possível salvar." }));
    setSalvando(false);
    if (!r.ok) return toast({ text: r.erro ?? "Não foi possível salvar.", tone: "error" });
    setMudou(false);
    toast({ text: "Imagens salvas. O site já mostra as novas." });
  };

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-28 sm:px-8">
      <PageHeader
        title="Imagens do site"
        subtitle="As fotos que dão o clima do site: o topo, a faixa, a órbita e a galeria. Fotos de peças, categorias e destaques ficam no cadastro de cada uma."
        actions={
          <div className="flex gap-2">
            <a href="/" target="_blank" rel="noreferrer" className={BOTAO_VAZIO}>
              <Icon name="open_in_new" className="size-4" /> Ver o site
            </a>
            <button type="button" className={BOTAO_CHEIO} disabled={salvando || !mudou} onClick={salvar}>
              {salvando ? "Salvando…" : mudou ? "Salvar e publicar" : "Salvo"}
            </button>
          </div>
        }
      />

      <div className="space-y-6">
        {SECOES.map((s) => {
          const lista = imagens[s.id];
          const original = iguaisAsOriginais(s.id, lista);
          return (
            <section key={s.id} className="card p-5 sm:p-6">
              <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 max-w-[640px]">
                  <h2 className="serif text-[22px] leading-tight">{s.titulo}</h2>
                  <p className="mt-1 text-[13.5px] text-[var(--ink-soft)]">{s.onde}</p>
                  <p className="mt-1 text-[12.5px] text-[var(--ink-faint)]">{s.formato}</p>
                </div>
                {original ? (
                  <span className="rounded-full bg-[var(--pill)] px-2.5 py-1 text-[12px] text-[var(--ink-soft)]">Fotos originais</span>
                ) : (
                  <button type="button" className={BOTAO_VAZIO} onClick={() => mudar(s.id, IMAGENS_PADRAO[s.id])}>
                    <Icon name="history" className="size-4" /> Voltar às originais
                  </button>
                )}
              </header>

              <div className={s.id === "faixa" ? "max-w-[560px]" : "grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5"}>
                {lista.map((img, n) => {
                  const molde = s.id === "galeria" ? MOLDES_DA_GALERIA[n] : null;
                  const proporcao = s.id === "faixa" ? "aspect-video" : molde ? "" : "aspect-square";
                  return (
                    <div key={`${n}-${srcDa(img)}`} className="flex min-w-0 flex-col gap-1">
                      <div style={molde ? { aspectRatio: `${molde.w} / ${molde.h}` } : undefined} className={molde ? "[&_button:first-child]:!aspect-auto [&_button:first-child]:h-full" : ""}>
                        <CampoFoto
                          transparente={s.recortada}
                          tratar={s.recortada}
                          proporcao={proporcao || "h-full"}
                          alt={img.alt}
                          url={srcDa(img)}
                          onChange={(f) => {
                            const nova = [...lista];
                            if (f) nova[n] = { ...img, imagemId: f.id, imagemUrl: f.url, fixa: "" };
                            else if (s.fixos) nova[n] = IMAGENS_PADRAO[s.id][n];
                            else nova.splice(n, 1);
                            mudar(s.id, nova);
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                {lista.length < s.max && s.id !== "faixa" ? (
                  <AdicionarFoto
                    transparente={s.recortada}
                    onAdd={(f) => mudar(s.id, [...lista, { imagemId: f.id, imagemUrl: f.url, fixa: "", alt: "" }])}
                  />
                ) : null}
              </div>
              {s.min > 1 && !s.fixos ? <p className="mt-3 text-[12px] text-[var(--ink-faint)]">De {s.min} a {s.max} fotos. "Tirar" remove só daqui; a foto continua guardada.</p> : null}
              {s.fixos ? <p className="mt-3 text-[12px] text-[var(--ink-faint)]">Oito espaços, cada um com seu formato. "Tirar" volta a foto original daquele espaço.</p> : null}
            </section>
          );
        })}
      </div>
    </main>
  );
}

function AdicionarFoto({ transparente, onAdd }: { transparente: boolean; onAdd: (f: { id: number; url: string }) => void }) {
  const [chave, setChave] = useState(0);
  return (
    <div key={chave} className="opacity-80 hover:opacity-100">
      <CampoFoto
        transparente={transparente}
        tratar={transparente}
        alt=""
        url=""
        onChange={(f) => {
          if (f) onAdd(f);
          setChave((c) => c + 1);
        }}
      />
    </div>
  );
}
