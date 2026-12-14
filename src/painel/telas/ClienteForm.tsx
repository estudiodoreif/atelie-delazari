"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader, { GHOST, PRIMARY, SECONDARY } from "@/painel/ui/PageHeader";
import { StatusPill } from "@/painel/ui/StatusDot";
import { useToast } from "@/painel/ui/Toasts";
import { emitChange } from "@/painel/ui/events";
import { Campo, Cartao, INPUT, Opcao, TEXTAREA } from "@/painel/ui/campos";
import { Empty } from "@/painel/ui/ui";
import { apagarCliente, salvarCliente } from "@/painel/acoes";
import { conferir, textoDoErro } from "@/painel/aviso";
import { ORIGENS_CLIENTE } from "@/painel/opcoes";
import { diaCurto, linkWhatsapp, reais } from "@/painel/formato";
import type { ClienteLinha, PedidoCard } from "@/painel/types";

// A ficha de um cliente: contato, de onde veio, notas e os pedidos dele.

export default function ClienteForm({ inicial, pedidos = [] }: { inicial: ClienteLinha; pedidos?: PedidoCard[] }) {
  const [c, setC] = useState(inicial);
  const [mexeu, setMexeu] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const novo = !c.id;
  const set = (patch: Partial<ClienteLinha>) => {
    setC((a) => ({ ...a, ...patch }));
    setMexeu(true);
  };
  const zap = linkWhatsapp(c.whatsapp);

  const salvar = async () => {
    if (!c.nome.trim()) return toast({ text: "Falta o nome.", tone: "error" });
    setSalvando(true);
    try {
      const id = await salvarCliente(novo ? null : c.id, { nome: c.nome.trim(), whatsapp: c.whatsapp, email: c.email, cidade: c.cidade, uf: c.uf, origem: c.origem, notas: c.notas, ativo: c.ativo });
      setMexeu(false);
      emitChange();
      toast({ text: novo ? `${c.nome} cadastrado` : `${c.nome} salvo` });
      if (novo) router.replace(`/painel/clientes/${id}`);
      else router.refresh();
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : "Não foi possível salvar.", tone: "error" });
    } finally {
      setSalvando(false);
    }
  };

  const apagar = async () => {
    if (!window.confirm(`Apagar ${c.nome}? Isso não tem volta.`)) return;
    try {
      await conferir(apagarCliente(c.id));
      emitChange();
      toast({ text: `${c.nome} apagado` });
      router.push("/painel/clientes");
    } catch (e) {
      toast({ text: textoDoErro(e, "Não foi possível apagar. Tente de novo."), tone: "error" });
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-28 sm:px-8">
      <PageHeader
        tabs={false}
        before={
          <Link href="/painel/clientes" className={`${GHOST} -ml-3 mb-3`}>
            <Icon name="arrow_back" className="size-[18px]" /> Clientes
          </Link>
        }
        title={novo ? "Novo cliente" : c.nome}
        subtitle={novo ? "Nome e WhatsApp já bastam." : c.pedidos ? `${c.pedidos} pedido${c.pedidos > 1 ? "s" : ""}${c.gasto ? `, ${reais(c.gasto)} em peças entregues` : ""}.` : "Ainda sem pedidos."}
        actions={
          <>
            {zap ? (
              <a href={zap} target="_blank" rel="noreferrer" className={SECONDARY}>
                <Icon name="chat" className="size-[18px]" /> WhatsApp
              </a>
            ) : null}
            <button type="button" onClick={salvar} disabled={salvando} className={PRIMARY}>
              <Icon name="check" className="size-[18px]" /> {salvando ? "Salvando…" : "Salvar"}
            </button>
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Cartao titulo="Contato">
            <Campo label="Nome">
              <input value={c.nome} onChange={(e) => set({ nome: e.target.value })} className={INPUT} autoFocus={novo} />
            </Campo>
            <div className="grid gap-5 sm:grid-cols-2">
              <Campo label="WhatsApp">
                <input value={c.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} inputMode="tel" placeholder="47 99999-9999" className={INPUT} />
              </Campo>
              <Campo label="E-mail">
                <input value={c.email} onChange={(e) => set({ email: e.target.value })} type="email" className={INPUT} />
              </Campo>
              <div className="grid grid-cols-[minmax(0,1fr)_72px] gap-3">
                <Campo label="Cidade">
                  <input value={c.cidade} onChange={(e) => set({ cidade: e.target.value })} className={INPUT} />
                </Campo>
                <Campo label="UF">
                  <input value={c.uf} onChange={(e) => set({ uf: e.target.value.toUpperCase().slice(0, 2) })} className={`${INPUT} uppercase`} />
                </Campo>
              </div>
              <Campo label="Chegou por">
                <select value={c.origem ?? ""} onChange={(e) => set({ origem: e.target.value || null })} className={INPUT}>
                  <option value="">—</option>
                  {ORIGENS_CLIENTE.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
            <Campo label="Notas">
              <textarea value={c.notas} onChange={(e) => set({ notas: e.target.value })} placeholder="Gostos, medidas da casa, datas que importam…" className={TEXTAREA} />
            </Campo>
            <Opcao checked={c.ativo} onChange={(ativo) => set({ ativo })} label="Ativo" dica="Desative quem não compra mais: some da lista, mas os pedidos ficam." />
          </Cartao>
          {!novo ? (
            <button type="button" onClick={apagar} className={`${GHOST} -ml-3 self-start text-[var(--late)]`}>
              <Icon name="delete" className="size-[18px]" /> Apagar cliente
            </button>
          ) : null}
        </div>
        {!novo ? (
          <aside className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[12.5px] font-medium text-[var(--ink-soft)]">Pedidos</h2>
              <Link href={`/painel/pedidos/novo?cliente=${c.id}`} className={`${GHOST} -mr-3`}>
                <Icon name="add" className="size-[18px]" /> Pedido
              </Link>
            </div>
            {pedidos.length ? (
              <div className="card divide-y divide-[var(--line)] overflow-hidden">
                {pedidos.map((p) => (
                  <Link key={p.id} href={`/painel/pedidos/${p.id}`} className="flex flex-col gap-1.5 px-4 py-3 hover:bg-[var(--hover)]">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-medium">
                        <span className="mr-1.5 text-[12px] tabular-nums text-[var(--ink-faint)]">#{p.numero}</span>
                        {p.titulo}
                      </span>
                      <span className="text-[13.5px] tabular-nums">{reais(p.total)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2 text-[12px] text-[var(--ink-faint)]">
                      <StatusPill status={p.etapa} kind="pedido" />
                      {p.prazo ? diaCurto(p.prazo) : ""}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty>Nenhum pedido ainda.</Empty>
            )}
          </aside>
        ) : null}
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
