"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader, { chip } from "@/painel/ui/PageHeader";
import { StatusSelect } from "@/painel/ui/StatusDot";
import { useToast } from "@/painel/ui/Toasts";
import { Empty, ROW, SUB } from "@/painel/ui/ui";
import { emitChange } from "@/painel/ui/events";
import { apagarProduto, mudarProduto } from "@/painel/acoes";
import { Confirmar } from "@/painel/ui/Modal";
import { confere, reais } from "@/painel/formato";
import type { Situacao } from "@/painel/opcoes";
import type { ProdutoLinha } from "@/painel/types";

type Filtro = "todos" | Situacao | "rascunho" | "destaque";
const FILTROS: { value: Filtro; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "pronta", label: "Pronta entrega" },
  { value: "encomenda", label: "Sob encomenda" },
  { value: "esgotado", label: "Esgotados" },
  { value: "destaque", label: "Em destaque" },
  { value: "rascunho", label: "Rascunhos" },
];

/** A vitrine no painel: cada peça numa linha, com a situação e o "no ar" trocados ali mesmo. */
export default function ProdutosTela({ produtos: iniciais }: { produtos: ProdutoLinha[] }) {
  const [produtos, setProdutos] = useState(iniciais);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const toast = useToast();
  const [apagando, setApagando] = useState<ProdutoLinha | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // Apagar direto da lista, depois de perguntar. Quem só quer tirar do site usa o "No site".
  const apagar = async () => {
    if (!apagando) return;
    setOcupado(true);
    try {
      await apagarProduto(apagando.id);
      setProdutos((lista) => lista.filter((p) => p.id !== apagando.id));
      emitChange();
      toast({ text: `${apagando.nome} foi apagado` });
      setApagando(null);
    } catch {
      toast({ text: "Não foi possível apagar.", tone: "error" });
    } finally {
      setOcupado(false);
    }
  };

  const visiveis = useMemo(
    () =>
      produtos.filter((p) => {
        if (!confere(busca, p.nome, p.categoria, p.madeira)) return false;
        if (filtro === "rascunho") return !p.publicado;
        if (filtro === "destaque") return p.destaque;
        if (filtro !== "todos") return p.situacao === filtro;
        return true;
      }),
    [produtos, busca, filtro],
  );

  const mudar = async (id: number, patch: Parameters<typeof mudarProduto>[1], aviso: string) => {
    const antes = produtos;
    setProdutos((lista) => lista.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    try {
      const novo = await mudarProduto(id, patch);
      setProdutos((lista) => lista.map((p) => (p.id === id ? novo : p)));
      emitChange();
      toast({ text: aviso });
    } catch {
      setProdutos(antes);
      toast({ text: "Não foi possível salvar.", tone: "error" });
    }
  };

  const noAr = produtos.filter((p) => p.publicado).length;

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-20 sm:px-8">
      <PageHeader
        title="Produtos"
        count={produtos.length}
        subtitle={`${noAr} no site · o que muda aqui aparece na loja em segundos.`}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-xs">
          <Icon name="search" className="pointer-events-none absolute left-2.5 size-[18px] text-[var(--ink-faint)]" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar peça, categoria, madeira"
            aria-label="Buscar produtos"
            className="h-8 w-full rounded-[9px] border border-[var(--line)] bg-[var(--raised)] pl-8 pr-3 text-[13px] outline-none focus:border-[var(--foreground)]"
          />
        </label>
        {FILTROS.map((f) => (
          <button key={f.value} type="button" onClick={() => setFiltro(f.value)} className={chip(filtro === f.value)}>
            {f.label}
          </button>
        ))}
      </div>

      {visiveis.length ? (
        <div data-tour="produtos-lista" className="grouped flex flex-col gap-px">
          {visiveis.map((p, n) => (
            <div key={p.id} className={`${ROW} !py-2`}>
              <Link href={`/painel/loja/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex size-14 flex-none items-center justify-center overflow-hidden rounded-[10px] bg-[var(--app)]">
                  {p.foto ? <img src={p.foto} alt="" className="size-full object-contain p-1" /> : <Icon name="photo_camera" className="size-5 text-[var(--ink-faint)]" />}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 truncate text-[14.5px] font-medium">
                    {p.nome}
                    {p.destaque ? <Icon name="star" className="size-4 text-[var(--accent)]" /> : null}
                    {!p.publicado ? <span className="rounded-full bg-[var(--pill)] px-2 py-0.5 text-[11px] text-[var(--ink-soft)]">Rascunho</span> : null}
                  </span>
                  <span className={SUB}>
                    {[p.categoria, p.madeira].filter(Boolean).join(" · ")}
                    {p.situacao === "pronta" && p.quantidade != null ? ` · ${p.quantidade} em estoque` : ""}
                  </span>
                </span>
              </Link>
              <span className="hidden w-28 flex-none text-right text-[13.5px] tabular-nums sm:block">{p.preco != null ? reais(p.preco) : "Sob consulta"}</span>
              <span className="flex-none" data-tour={n === 0 ? "produto-situacao" : undefined}>
                <StatusSelect
                  kind="situacao"
                  label={`Situação de ${p.nome}`}
                  value={p.situacao}
                  onChange={(situacao) => mudar(p.id, { situacao: situacao as Situacao }, `${p.nome}: situação trocada`)}
                />
              </span>
              <button
                type="button"
                role="switch"
                data-tour={n === 0 ? "produto-no-site" : undefined}
                aria-checked={p.publicado}
                aria-label={`${p.nome} no site`}
                title={p.publicado ? "No site. Clique para tirar." : "Fora do site. Clique para publicar."}
                onClick={() => mudar(p.id, { publicado: !p.publicado }, p.publicado ? `${p.nome} saiu do site` : `${p.nome} está no site`)}
                className="hidden flex-none items-center gap-2 text-[12px] text-[var(--ink-soft)] md:flex"
              >
                <span className={`relative h-[18px] w-[30px] rounded-full transition-colors ${p.publicado ? "bg-[var(--foreground)]" : "bg-[var(--pill-hover)]"}`}>
                  <span className={`absolute left-0 top-[2px] size-[14px] rounded-full bg-[var(--background)] transition-transform ${p.publicado ? "translate-x-[14px]" : "translate-x-[2px]"}`} />
                </span>
                <span className="w-12 text-left">{p.publicado ? "No site" : "Fora"}</span>
              </button>
              <button
                type="button"
                onClick={() => setApagando(p)}
                aria-label={`Apagar ${p.nome}`}
                title="Apagar produto"
                className="flex size-8 flex-none items-center justify-center rounded-[8px] text-[var(--ink-faint)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--late)]"
              >
                <Icon name="delete" className="size-[18px]" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <Empty>{busca || filtro !== "todos" ? "Nenhuma peça com esse filtro." : "Nenhum produto ainda. Comece pelo botão Novo produto."}</Empty>
      )}

      <Confirmar
        aberto={apagando !== null}
        titulo={`Apagar ${apagando?.nome ?? ""}?`}
        texto={
          <>
            A peça sai do painel e do site, com fotos e textos, e isso não tem volta. Se a ideia é só tirar da loja por um tempo, desligue o{" "}
            <strong className="font-medium text-[var(--foreground)]">No site</strong>.
          </>
        }
        confirmar="Apagar produto"
        ocupado={ocupado}
        aoConfirmar={apagar}
        aoCancelar={() => setApagando(null)}
      />
    </main>
  );
}
