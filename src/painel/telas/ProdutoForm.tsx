"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader, { GHOST, PRIMARY, SECONDARY } from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { emitChange } from "@/painel/ui/events";
import { Campo, CampoFoto, CampoNumero, CampoReais, Cartao, INPUT, Opcao, TEXTAREA } from "@/painel/ui/campos";
import { apagarProduto, salvarProduto, type ProdutoDados } from "@/painel/acoes";
import { ACABAMENTOS, GENEROS, SITUACOES, TECNICAS } from "@/painel/opcoes";
import { botaoDaSituacao, linhaDoCard, precoDoCard } from "@/lib/loja";

type Madeira = { id: number; nome: string; tom: string; frase: string };
type Opcoes = { categorias: { id: number; nome: string }[]; madeiras: Madeira[] };

import { type ProdutoInicial } from "@/painel/produto";


/** O card do catálogo como o site desenha, para ver o resultado antes de salvar. */
function Previa({ p, madeira }: { p: ProdutoInicial; madeira: Madeira | undefined }) {
  const chamada = p.chamada.trim() ? p.chamada.toUpperCase() : linhaDoCard(p.tecnica, p.genero, madeira?.frase ?? "madeira");
  return (
    <div className="sticky top-20 flex flex-col gap-3">
      <span className="text-[12px] font-medium text-[var(--ink-soft)]">Como aparece na loja</span>
      <article className="flex h-[420px] flex-col justify-between rounded-xl border border-[#eaeaea] bg-white px-6 py-4 text-black">
        <div className="flex items-center justify-between">
          <p className="font-[family-name:var(--font-rockwell-condensed)] text-[28px] tracking-[2px] opacity-60">01</p>
          <span className="text-[11px] uppercase tracking-[1px] text-black/50">{SITUACOES.find((s) => s.value === p.situacao)?.label}</span>
        </div>
        {p.fotoUrl ? <img src={p.fotoUrl} alt="" className="min-h-0 w-full flex-1 object-contain py-2" /> : <div className="flex-1" />}
        <div className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-[family-name:var(--font-rockwell-condensed)] text-[22px] uppercase leading-7">{p.nome || "Nome da peça"}</p>
              <p className="font-[family-name:var(--font-rockwell-condensed)] text-[14px] text-black/40">{chamada}</p>
            </div>
            <p className="shrink-0 whitespace-nowrap font-[family-name:var(--font-rockwell-condensed)] text-[24px]">{precoDoCard(p)}</p>
          </div>
          <span className="flex items-center justify-center rounded-full bg-black px-4 py-2 font-[family-name:var(--font-rockwell-condensed)] text-[15px] text-white">
            {botaoDaSituacao(p.situacao)}
          </span>
        </div>
      </article>
      {!p.publicado ? <p className="text-[12.5px] text-[var(--ink-faint)]">Rascunho: não aparece no site até ser publicado.</p> : null}
    </div>
  );
}

export default function ProdutoForm({ inicial, opcoes }: { inicial: ProdutoInicial; opcoes: Opcoes }) {
  const [p, setP] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const [mexeu, setMexeu] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const novo = p.id === null;
  const set = (patch: Partial<ProdutoInicial>) => {
    setP((atual) => ({ ...atual, ...patch }));
    setMexeu(true);
  };
  const madeira = opcoes.madeiras.find((m) => m.id === p.madeira);

  // Sair com mudanças sem salvar pede confirmação do navegador.
  useEffect(() => {
    if (!mexeu) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [mexeu]);

  const faltando = [!p.nome.trim() && "o nome", !p.categoria && "a categoria", !p.madeira && "a madeira", !p.foto && "a foto", p.destaque && !p.fundoDestaque && "o fundo do banner"].filter(Boolean);

  const salvar = async () => {
    if (faltando.length) return toast({ text: `Falta ${faltando.join(", ")}.`, tone: "error" });
    setSalvando(true);
    try {
      const { id, fotoUrl, fundoUrl, galeriaUrls, ...dados } = p;
      void fotoUrl;
      void fundoUrl;
      void galeriaUrls;
      const salvo = await salvarProduto(id, dados);
      setMexeu(false);
      emitChange();
      toast({ text: novo ? `${p.nome} cadastrado` : `${p.nome} salvo`, action: { label: "Ver na loja", run: () => window.open("/#catalogo", "_blank") } });
      if (novo) router.replace(`/painel/loja/${salvo}`);
      else setP((atual) => ({ ...atual, id: salvo }));
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : "Não foi possível salvar.", tone: "error" });
    } finally {
      setSalvando(false);
    }
  };

  const apagar = async () => {
    if (!p.id || !window.confirm(`Apagar ${p.nome}? Isso não tem volta. Para só tirar do site, desligue "Publicado".`)) return;
    await apagarProduto(p.id);
    emitChange();
    toast({ text: `${p.nome} apagado` });
    router.push("/painel/loja");
  };

  const outras = opcoes.madeiras.filter((m) => m.id !== p.madeira);

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-28 sm:px-8">
      <PageHeader
        tabs={false}
        before={
          <Link href="/painel/loja" className={`${GHOST} -ml-3 mb-3`}>
            <Icon name="arrow_back" className="size-[18px]" /> Produtos
          </Link>
        }
        title={novo ? "Novo produto" : p.nome || "Produto"}
        subtitle={novo ? "Preencha e salve: a peça entra no catálogo do site." : "As mudanças vão para o site quando você salvar."}
        actions={
          <>
            {!novo ? (
              <a href="/#catalogo" target="_blank" rel="noreferrer" className={SECONDARY}>
                <Icon name="arrow_outward" className="size-[18px]" /> Ver na loja
              </a>
            ) : null}
            <button type="button" onClick={salvar} disabled={salvando} className={PRIMARY}>
              <Icon name="check" className="size-[18px]" /> {salvando ? "Salvando…" : "Salvar"}
            </button>
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Cartao titulo="A peça">
            <Campo label="Nome">
              <input value={p.nome} onChange={(e) => set({ nome: e.target.value })} placeholder="Tábua de Queijos" className={INPUT} autoFocus={novo} />
            </Campo>
            <div className="grid gap-5 sm:grid-cols-2">
              <Campo label="Categoria">
                <select value={p.categoria ?? ""} onChange={(e) => set({ categoria: e.target.value ? Number(e.target.value) : null })} className={INPUT}>
                  <option value="">Escolha</option>
                  {opcoes.categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label="Acabamento">
                <select value={p.acabamento ?? ""} onChange={(e) => set({ acabamento: e.target.value || null })} className={INPUT}>
                  <option value="">Não informar</option>
                  {ACABAMENTOS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
            <Campo label="Madeira (a da foto)">
              <div className="flex flex-wrap gap-2">
                {opcoes.madeiras.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => set({ madeira: m.id, outrasMadeiras: p.outrasMadeiras.filter((o) => o !== m.id) })}
                    aria-pressed={p.madeira === m.id}
                    className={`flex h-9 items-center gap-2 rounded-full border pl-1.5 pr-3.5 text-[13px] transition-colors ${
                      p.madeira === m.id ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]" : "border-[var(--line)] hover:bg-[var(--hover)]"
                    }`}
                  >
                    <span className="size-6 rounded-full ring-1 ring-black/10" style={{ backgroundColor: m.tom || "#ccc" }} />
                    {m.nome}
                  </button>
                ))}
              </div>
            </Campo>
            <Campo label="Também faço em" dica="Opcional. O cliente pode pedir a peça nessas madeiras, pelo mesmo preço.">
              <div className="flex flex-wrap gap-2">
                {outras.map((m) => {
                  const on = p.outrasMadeiras.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set({ outrasMadeiras: on ? p.outrasMadeiras.filter((o) => o !== m.id) : [...p.outrasMadeiras, m.id] })}
                      className={`flex h-8 items-center gap-2 rounded-full border pl-1 pr-3 text-[12.5px] transition-colors ${on ? "border-[var(--foreground)]" : "border-[var(--line)] text-[var(--ink-soft)] hover:bg-[var(--hover)]"}`}
                    >
                      <span className="size-5 rounded-full ring-1 ring-black/10" style={{ backgroundColor: m.tom || "#ccc" }} />
                      {m.nome}
                      {on ? <Icon name="check" className="size-4" /> : null}
                    </button>
                  );
                })}
              </div>
            </Campo>
            <div className="grid gap-5 sm:grid-cols-2">
              <Campo label="Técnica">
                <select value={p.tecnica} onChange={(e) => set({ tecnica: e.target.value })} className={INPUT}>
                  {TECNICAS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo label="O nome da peça é">
                <select value={p.genero} onChange={(e) => set({ genero: e.target.value })} className={INPUT}>
                  {GENEROS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
            <Campo label="Linha do card" dica={`Vazio, sai sozinha: ${linhaDoCard(p.tecnica, p.genero, madeira?.frase ?? "madeira")}`}>
              <input value={p.chamada} onChange={(e) => set({ chamada: e.target.value })} placeholder="Deixe vazio para a linha automática" className={INPUT} />
            </Campo>
            <Campo label="Descrição">
              <textarea value={p.descricao} onChange={(e) => set({ descricao: e.target.value })} placeholder="A história da peça, o uso, o que a faz especial." className={TEXTAREA} />
            </Campo>
            <Campo label="Cuidados de uso">
              <textarea value={p.cuidados} onChange={(e) => set({ cuidados: e.target.value })} placeholder="Lavar à mão, secar logo, hidratar com óleo mineral de vez em quando." className={TEXTAREA} />
            </Campo>
          </Cartao>

          <Cartao titulo="Preço e venda">
            <div className="grid gap-5 sm:grid-cols-2">
              <Campo label="Preço">
                <CampoReais value={p.preco} onChange={(preco) => set({ preco })} />
              </Campo>
              <Campo label="Preço promocional" dica="Opcional. Quando preenchido, é o que aparece no card.">
                <CampoReais value={p.precoPromocional} onChange={(precoPromocional) => set({ precoPromocional })} placeholder="" />
              </Campo>
            </div>
            <Opcao checked={p.sobConsulta} onChange={(sobConsulta) => set({ sobConsulta })} label="Preço sob consulta" dica="O card mostra “Sob consulta” no lugar do valor." />
            <Campo label="Situação">
              <div className="grid gap-2 sm:grid-cols-3">
                {SITUACOES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    aria-pressed={p.situacao === s.value}
                    onClick={() => set({ situacao: s.value })}
                    className={`rounded-[12px] border px-3.5 py-3 text-left transition-colors ${p.situacao === s.value ? "border-[var(--foreground)] bg-[var(--hover)]" : "border-[var(--line)] hover:bg-[var(--hover)]"}`}
                  >
                    <span className="block text-[14px] font-medium">{s.label}</span>
                    <span className="mt-0.5 block text-[11.5px] text-[var(--ink-faint)]">Botão: {s.botao.toLowerCase()}</span>
                  </button>
                ))}
              </div>
            </Campo>
            {p.situacao === "pronta" ? (
              <Campo label="Quantidade em estoque" dica="Opcional. Vazio: não controla a quantidade.">
                <CampoNumero value={p.quantidade} onChange={(quantidade) => set({ quantidade })} sufixo="peças" />
              </Campo>
            ) : null}
            {p.situacao === "encomenda" ? (
              <Campo label="Prazo de produção" dica="Entra na mensagem do WhatsApp.">
                <CampoNumero value={p.prazoDias} onChange={(prazoDias) => set({ prazoDias })} sufixo="dias" />
              </Campo>
            ) : null}
          </Cartao>

          <Cartao titulo="Fotos e vitrine">
            <div className="grid gap-5 sm:grid-cols-2">
              <Campo label="Foto principal" dica="PNG ou WebP com fundo transparente: o card é branco e mostra a peça inteira.">
                <CampoFoto transparente tratar alt={p.nome} url={p.fotoUrl} onChange={(f) => set({ foto: f?.id ?? null, fotoUrl: f?.url ?? "" })} />
              </Campo>
              <div className="flex flex-col gap-5">
                <Opcao checked={p.publicado} onChange={(publicado) => set({ publicado })} label="Publicado" dica="Desligado, a peça fica guardada como rascunho." />
                <Opcao checked={p.noKit} onChange={(noKit) => set({ noKit })} label="Entra no Monte seu kit" />
                <Opcao checked={p.destaque} onChange={(destaque) => set({ destaque })} label="Em destaque na home" dica="Vai para o banner grande, com uma foto de ambiente atrás." />
              </div>
            </div>
            {p.destaque ? (
              <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_160px]">
                <Campo label="Fundo do banner" dica="Foto de ambiente, na horizontal (1920 × 1080).">
                  <CampoFoto proporcao="aspect-video" alt="" url={p.fundoUrl} onChange={(f) => set({ fundoDestaque: f?.id ?? null, fundoUrl: f?.url ?? "" })} />
                </Campo>
                <Campo label="Ordem no banner">
                  <CampoNumero value={p.ordemDestaque} onChange={(ordemDestaque) => set({ ordemDestaque })} min={1} />
                </Campo>
              </div>
            ) : null}
          </Cartao>

          <Cartao titulo="Medidas">
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-5">
              {(
                [
                  ["largura", "Largura", "cm"],
                  ["altura", "Altura", "cm"],
                  ["profundidade", "Profund.", "cm"],
                  ["diametro", "Diâmetro", "cm"],
                  ["peso", "Peso", "g"],
                ] as const
              ).map(([chave, label, sufixo]) => (
                <Campo key={chave} label={label}>
                  <CampoNumero value={p.medidas[chave]} onChange={(v) => set({ medidas: { ...p.medidas, [chave]: v } })} sufixo={sufixo} />
                </Campo>
              ))}
            </div>
          </Cartao>

          {!novo ? (
            <button type="button" onClick={apagar} className={`${GHOST} self-start text-[var(--late)]`}>
              <Icon name="delete" className="size-[18px]" /> Apagar produto
            </button>
          ) : null}
        </div>
        <div className="hidden lg:block">
          <Previa p={p} madeira={madeira} />
        </div>
      </div>

      {mexeu ? (
        <div className="fixed inset-x-3 bottom-[calc(var(--acima-da-barra)+8px)] z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-full bg-[var(--foreground)] py-2 pl-5 pr-2 text-[13.5px] text-[var(--background)] shadow-lg lg:bottom-6">
          Mudanças sem salvar
          <button type="button" onClick={salvar} disabled={salvando} className="h-9 rounded-full bg-[var(--background)] px-4 font-medium text-[var(--foreground)]">
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      ) : null}
    </main>
  );
}
