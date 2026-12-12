"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { Campo, CampoFoto, Cartao, INPUT, Opcao, TEXTAREA } from "@/painel/ui/campos";
import { BOTAO_CHEIO, BOTAO_VAZIO, Confirmar } from "@/painel/ui/Modal";
import { salvarPaginaDeLinks } from "@/painel/links-acoes";
import { enderecoValido, imagemDoBotao, type BotaoDeLink, type PaginaDeLinks } from "@/lib/links";

const NOVO: BotaoDeLink = { titulo: "", url: "", imagemId: null, imagemUrl: "", imagemFixa: "", ativo: true };

/**
 * A página de links (12/12/2026): o "linktree" do ateliê, editado aqui e mostrado em /links. À direita, a
 * página como está no ar (recarrega ao salvar). O endereço vai na bio do Instagram.
 */
export default function LinksTela({ inicial, whatsapp, instagram }: { inicial: PaginaDeLinks; whatsapp: string; instagram: string }) {
  const toast = useToast();
  const [p, setP] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const [mudou, setMudou] = useState(false);
  const [apagar, setApagar] = useState<number | null>(null);
  const [versao, setVersao] = useState(0);
  const [endereco, setEndereco] = useState("/links");
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => setEndereco(`${window.location.origin}/links`), []);

  const mudar = (patch: Partial<PaginaDeLinks>) => {
    setP((x) => ({ ...x, ...patch }));
    setMudou(true);
  };
  const mudarBotao = (i: number, patch: Partial<BotaoDeLink>) => mudar({ botoes: p.botoes.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= p.botoes.length) return;
    const lista = [...p.botoes];
    [lista[i], lista[j]] = [lista[j], lista[i]];
    mudar({ botoes: lista });
  };

  const salvar = async () => {
    setSalvando(true);
    const r = await salvarPaginaDeLinks(p).catch(() => ({ ok: false, erro: "Não foi possível salvar." }));
    setSalvando(false);
    if (!r.ok) return toast({ text: r.erro ?? "Não foi possível salvar.", tone: "error" });
    setP((x) => ({ ...x, salva: true }));
    setMudou(false);
    setVersao((v) => v + 1);
    toast({ text: "Página de links salva" });
  };

  const copiar = async () => {
    await navigator.clipboard.writeText(endereco).catch(() => undefined);
    toast({ text: "Endereço copiado. Cole na bio do Instagram." });
  };

  const atalhos = [
    { rotulo: "WhatsApp da loja", titulo: "WhatsApp", url: whatsapp ? `https://wa.me/${whatsapp}` : "" },
    { rotulo: "Instagram", titulo: "Instagram", url: instagram },
    { rotulo: "Site", titulo: "Conheça as peças", url: "/" },
    { rotulo: "Monte seu kit", titulo: "Monte seu kit", url: "/#kit" },
    { rotulo: "Catálogo", titulo: "Catálogo", url: "/#catalogo" },
  ].filter((a) => a.url);

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-28 sm:px-8">
      <PageHeader
        title="Página de links"
        subtitle="O link da bio do Instagram: a foto, uma frase e os botões que levam ao site, ao WhatsApp e ao que mais quiser."
        actions={
          <button type="button" className={BOTAO_CHEIO} disabled={salvando || (!mudou && p.salva)} onClick={salvar}>
            {salvando ? "Salvando…" : mudou || !p.salva ? "Salvar e publicar" : "Salvo"}
          </button>
        }
      />

      <div className="card mb-6 flex flex-wrap items-center gap-3 p-4">
        <Icon name="link" className="size-5 text-[var(--ink-soft)]" />
        <span className="min-w-0 flex-1 truncate font-medium tabular-nums">{endereco}</span>
        <button type="button" className={BOTAO_VAZIO} onClick={copiar}>
          <Icon name="content_copy" className="size-4" /> Copiar
        </button>
        <a href="/links" target="_blank" rel="noreferrer" className={BOTAO_VAZIO}>
          <Icon name="open_in_new" className="size-4" /> Abrir
        </a>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Cartao titulo="Perfil">
            <div className="grid gap-5 sm:grid-cols-[140px_minmax(0,1fr)]">
              <Campo label="Foto" dica="Quadrada. Sem foto, vai o símbolo da marca.">
                <CampoFoto alt={p.nome} url={p.fotoUrl} onChange={(f) => mudar({ fotoId: f?.id ?? null, fotoUrl: f?.url ?? "" })} />
              </Campo>
              <div className="flex flex-col gap-4">
                <Campo label="Nome">
                  <input className={INPUT} value={p.nome} maxLength={80} onChange={(e) => mudar({ nome: e.target.value })} />
                </Campo>
                <Campo label="Frase">
                  <textarea className={TEXTAREA} value={p.frase} maxLength={200} onChange={(e) => mudar({ frase: e.target.value })} />
                </Campo>
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                  <Opcao checked={p.mostrarInstagram} onChange={(v) => mudar({ mostrarInstagram: v })} label="Ícone do Instagram" />
                  <Opcao checked={p.mostrarWhatsapp} onChange={(v) => mudar({ mostrarWhatsapp: v })} label="Ícone do WhatsApp" />
                  <Opcao checked={p.mostrarFacebook} onChange={(v) => mudar({ mostrarFacebook: v })} label="Ícone do Facebook" />
                </div>
                <p className="text-[12.5px] text-[var(--ink-faint)]">Os ícones usam os endereços de Loja › Configurações.</p>
              </div>
            </div>
          </Cartao>

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold">Botões</h2>
              <span className="text-[12.5px] text-[var(--ink-faint)]">Com imagem, o botão vira um cartão grande.</span>
            </div>
            <div className="space-y-3">
              {p.botoes.map((b, i) => {
                const ruim = b.url.trim() !== "" && !enderecoValido(b.url);
                return (
                  <div key={i} className={`card p-4 ${b.ativo ? "" : "opacity-60"}`}>
                    <div className="grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
                      <CampoFoto
                        proporcao="aspect-[16/10]"
                        alt={b.titulo}
                        url={imagemDoBotao(b)}
                        onChange={(f) => mudarBotao(i, { imagemId: f?.id ?? null, imagemUrl: f?.url ?? "", imagemFixa: "" })}
                      />
                      <div className="flex min-w-0 flex-col gap-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Campo label="Texto">
                            <input className={INPUT} value={b.titulo} maxLength={80} onChange={(e) => mudarBotao(i, { titulo: e.target.value })} placeholder="Ex.: Conheça as peças" />
                          </Campo>
                          <Campo label="Endereço" dica={ruim ? <span className="text-[var(--late)]">Comece com https://</span> : undefined}>
                            <input className={INPUT} value={b.url} onChange={(e) => mudarBotao(i, { url: e.target.value })} placeholder="https://" inputMode="url" />
                          </Campo>
                        </div>
                        {!b.url ? (
                          <div className="flex flex-wrap gap-1.5">
                            {atalhos.map((a) => (
                              <button
                                key={a.rotulo}
                                type="button"
                                onClick={() => mudarBotao(i, { url: a.url, titulo: b.titulo || a.titulo })}
                                className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[12.5px] hover:bg-[var(--pill)]"
                              >
                                {a.rotulo}
                              </button>
                            ))}
                          </div>
                        ) : null}
                        <div className="flex flex-wrap items-center gap-2">
                          <Opcao checked={b.ativo} onChange={(v) => mudarBotao(i, { ativo: v })} label={b.ativo ? "Aparece" : "Escondido"} />
                          <span className="flex-1" />
                          <button type="button" className={BOTAO_VAZIO} onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">
                            <Icon name="chevron_left" className="size-4 rotate-90" />
                          </button>
                          <button type="button" className={BOTAO_VAZIO} onClick={() => mover(i, 1)} disabled={i === p.botoes.length - 1} aria-label="Descer">
                            <Icon name="chevron_right" className="size-4 rotate-90" />
                          </button>
                          <button type="button" className={BOTAO_VAZIO} onClick={() => setApagar(i)} aria-label={`Tirar ${b.titulo || "o botão"}`}>
                            <Icon name="delete" className="size-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div ref={fim} />
            <button
              type="button"
              className={`${BOTAO_VAZIO} mt-3 w-full`}
              onClick={() => {
                mudar({ botoes: [...p.botoes, NOVO] });
                setTimeout(() => fim.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
              }}
            >
              <Icon name="add" className="size-4" /> Novo botão
            </button>
          </section>
        </div>

        <aside className="hidden xl:sticky xl:top-20 xl:block">
          <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-faint)]">{mudou ? "No ar (salve para atualizar)" : "No ar"}</p>
          <div className="overflow-hidden rounded-[32px] border-[6px] border-[var(--foreground)] bg-[#f7f6f4]">
            <iframe key={versao} src="/links" title="A página de links" className="h-[700px] w-full" />
          </div>
        </aside>
      </div>

      <Confirmar
        aberto={apagar != null}
        titulo="Tirar este botão?"
        texto={apagar != null ? `"${p.botoes[apagar]?.titulo || "Sem texto"}" sai da lista. Para só esconder, use o interruptor "Aparece".` : ""}
        confirmar="Tirar"
        aoConfirmar={() => {
          if (apagar != null) mudar({ botoes: p.botoes.filter((_, j) => j !== apagar) });
          setApagar(null);
        }}
        aoCancelar={() => setApagar(null)}
      />
    </main>
  );
}
