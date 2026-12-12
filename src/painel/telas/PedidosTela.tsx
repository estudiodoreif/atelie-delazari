"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader, { chip, ICON_BUTTON, BUSCA, LABEL } from "@/painel/ui/PageHeader";
import { StatusDot, StatusSelect } from "@/painel/ui/StatusDot";
import { useToast } from "@/painel/ui/Toasts";
import { emitChange } from "@/painel/ui/events";
import { Empty } from "@/painel/ui/ui";
import { moverPedido } from "@/painel/acoes";
import { ETAPAS_EM_ANDAMENTO, ETAPAS_PEDIDO, rotulo, type EtapaPedido } from "@/painel/opcoes";
import { atrasado, confere, diaCurto, reais } from "@/painel/formato";
import type { PedidoCard } from "@/painel/types";

// Os pedidos, do primeiro contato à entrega: um quadro com uma coluna por etapa (arrasta-se o cartão;
// no celular, um toque longo o levanta) ou a mesma coisa em lista. Mover para "Confirmado" lança o sinal
// e o restante no Caixa; para "Cancelado", tira o que ainda não foi pago.

// O que o leitor de tela diz enquanto um cartão é arrastado (o dnd-kit fala inglês por padrão).
const ACESSIBILIDADE = {
  screenReaderInstructions: { draggable: "Para levantar um pedido, aperte espaço ou enter. Use as setas para levá-lo a outra coluna e espaço ou enter para soltar. Esc cancela." },
  announcements: {
    onDragStart: ({ active }: { active: { id: string | number } }) => `Pedido ${active.id} levantado.`,
    onDragOver: ({ over }: { over: { id: string | number } | null }) => (over ? `Sobre a coluna ${rotulo(ETAPAS_PEDIDO, String(over.id))}.` : "Fora das colunas."),
    onDragEnd: ({ over }: { over: { id: string | number } | null }) => (over ? `Pedido solto em ${rotulo(ETAPAS_PEDIDO, String(over.id))}.` : "Pedido solto fora das colunas."),
    onDragCancel: () => "Arraste cancelado.",
  },
};

// No celular o quadro vira lista: uma coluna por vez não mostra nada (como no studio).
const CELULAR = "(max-width: 639px)";
const assinarCelular = (mudou: () => void) => {
  const q = window.matchMedia(CELULAR);
  q.addEventListener("change", mudou);
  return () => q.removeEventListener("change", mudou);
};

const DOBRADAS_PADRAO: EtapaPedido[] = ["entregue", "cancelado"];

function ordenar(pedidos: PedidoCard[]) {
  return [...pedidos].sort((a, b) => a.posicao - b.posicao || b.numero - a.numero);
}

function Cartao({ p, erguido }: { p: PedidoCard; erguido?: boolean }) {
  const late = atrasado(p.prazo) && p.etapa !== "entregue" && p.etapa !== "cancelado";
  return (
    <div className={`flex flex-col gap-1.5 rounded-[12px] bg-[var(--raised)] p-3 text-left ring-1 ring-black/[0.04] transition-shadow group-hover:ring-black/10 ${erguido ? "rotate-[1.5deg] shadow-[0_12px_32px_rgba(0,0,0,0.16)]" : ""}`}>
      <span className="flex items-baseline gap-1.5 text-[11.5px] tabular-nums text-[var(--ink-faint)]">
        #{p.numero}
        {p.cliente ? <span className="truncate">· {p.cliente.nome}</span> : null}
      </span>
      <span className="text-[14px] font-medium leading-snug">{p.titulo}</span>
      {p.resumo && p.resumo !== p.titulo ? <span className="truncate text-[12.5px] text-[var(--ink-soft)]">{p.resumo}</span> : null}
      <span className="mt-0.5 flex items-center justify-between gap-2 text-[12.5px]">
        <span className={`tabular-nums ${late ? "font-medium text-[var(--late)]" : "text-[var(--ink-soft)]"}`}>
          {p.prazo ? (
            <>
              <Icon name="calendar_today" className="mr-1 inline size-[14px] align-[-2px]" />
              {diaCurto(p.prazo)}
            </>
          ) : null}
        </span>
        <span className="tabular-nums">{p.total ? reais(p.total) : ""}</span>
      </span>
    </div>
  );
}

function CartaoArrastavel({ p, onAbrir }: { p: PedidoCard; onAbrir: (id: number) => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: p.id });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      {...attributes}
      role={undefined}
      aria-roledescription={undefined}
      aria-describedby={undefined}
      onClick={() => onAbrir(p.id)}
      className={`group block w-full touch-manipulation text-left ${isDragging ? "opacity-30" : ""}`}
    >
      <Cartao p={p} />
    </button>
  );
}

function Coluna({ etapa, label, pedidos, dobrada, onDobrar, onAbrir, arrastando }: { etapa: EtapaPedido; label: string; pedidos: PedidoCard[]; dobrada: boolean; onDobrar: () => void; onAbrir: (id: number) => void; arrastando: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: etapa });
  const fundo = isOver ? "bg-[var(--hover)]" : "bg-[var(--panel)]";
  const soma = pedidos.reduce((s, p) => s + p.total, 0);
  if (dobrada) {
    return (
      <section ref={setNodeRef} aria-label={`${label} (recolhida)`} className={`flex w-11 flex-none flex-col items-center self-stretch rounded-[18px] pb-3 pt-2 transition-colors ${fundo}`}>
        <button type="button" onClick={onDobrar} aria-label={`Abrir a coluna ${label}`} className={ICON_BUTTON}>
          <Icon name="chevron_right" className="size-5" />
        </button>
        <button type="button" onClick={onDobrar} tabIndex={-1} aria-hidden="true" className="mt-3 flex flex-col items-center gap-3">
          <StatusDot status={etapa} />
          <span className="text-[12px] tabular-nums text-[var(--ink-faint)]">{pedidos.length}</span>
          <span className="whitespace-nowrap text-[12px] font-medium text-[var(--ink-soft)] [writing-mode:vertical-rl]">{label}</span>
        </button>
      </section>
    );
  }
  return (
    <section ref={setNodeRef} aria-label={label} className={`flex w-[84vw] max-w-[300px] flex-none snap-start flex-col rounded-[18px] p-2 transition-colors sm:w-[264px] ${fundo}`}>
      <header className="flex h-10 items-center gap-2 pl-1.5">
        <StatusDot status={etapa} />
        <h2 className={`truncate ${LABEL} !text-[var(--foreground)]`}>{label}</h2>
        <span className="text-[12px] tabular-nums text-[var(--ink-faint)]">{pedidos.length}</span>
        {soma ? <span className="truncate text-[12px] tabular-nums text-[var(--ink-faint)]">· {reais(soma)}</span> : null}
        <button type="button" onClick={onDobrar} aria-label={`Recolher a coluna ${label}`} className={`ml-auto ${ICON_BUTTON} size-7`}>
          <Icon name="chevron_left" className="size-[18px]" />
        </button>
      </header>
      <div className="flex min-h-16 flex-col gap-1.5">
        {pedidos.map((p) => (
          <CartaoArrastavel key={p.id} p={p} onAbrir={onAbrir} />
        ))}
        {!pedidos.length && !arrastando ? <p className="px-2 py-3 text-[12.5px] text-[var(--ink-faint)]">Nenhum pedido.</p> : null}
      </div>
    </section>
  );
}

export default function PedidosTela({ pedidos: inicial, vista: pedida }: { pedidos: PedidoCard[]; vista: "quadro" | "lista" }) {
  const celular = useSyncExternalStore(assinarCelular, () => window.matchMedia(CELULAR).matches, () => false);
  const vista = celular ? "lista" : pedida;
  const [pedidos, setPedidos] = useState(inicial);
  const [busca, setBusca] = useState("");
  const [so, setSo] = useState<"" | "atrasados" | "andamento">("");
  const [dobradas, setDobradas] = useState<EtapaPedido[]>(DOBRADAS_PADRAO);
  const [erguido, setErguido] = useState<PedidoCard | null>(null);
  const soltouEm = useRef(0);
  const router = useRouter();
  const toast = useToast();
  useEffect(() => setPedidos(inicial), [inicial]);

  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));

  const visiveis = useMemo(
    () =>
      ordenar(pedidos).filter(
        (p) =>
          confere(busca, p.titulo, p.cliente?.nome, p.resumo, String(p.numero)) &&
          (so !== "atrasados" || (atrasado(p.prazo) && ETAPAS_EM_ANDAMENTO.includes(p.etapa))) &&
          (so !== "andamento" || ETAPAS_EM_ANDAMENTO.includes(p.etapa)),
      ),
    [pedidos, busca, so],
  );

  const mover = async (p: PedidoCard, etapa: EtapaPedido) => {
    if (p.etapa === etapa) return;
    const antes = pedidos;
    const coluna = ordenar(pedidos.filter((x) => x.etapa === etapa && x.id !== p.id));
    const ordem = [...coluna.map((x) => x.id), p.id];
    setPedidos((lista) => lista.map((x) => (x.id === p.id ? { ...x, etapa, posicao: ordem.length - 1 } : coluna.some((c) => c.id === x.id) ? { ...x, posicao: ordem.indexOf(x.id) } : x)));
    try {
      await moverPedido(p.id, etapa, ordem);
      emitChange();
      const caixa = ETAPAS_EM_ANDAMENTO.includes(etapa) && !ETAPAS_EM_ANDAMENTO.includes(p.etapa) && p.total > 0 ? " · lançado no Caixa" : "";
      toast({ text: `#${p.numero} em ${rotulo(ETAPAS_PEDIDO, etapa)}${caixa}`, action: { label: "Desfazer", run: () => mover({ ...p, etapa }, p.etapa) } });
      router.refresh();
    } catch (e) {
      setPedidos(antes);
      toast({ text: e instanceof Error ? e.message : "Não foi possível mover.", tone: "error" });
    }
  };

  const onDragStart = ({ active }: DragStartEvent) => setErguido(pedidos.find((p) => p.id === active.id) ?? null);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setErguido(null);
    soltouEm.current = Date.now();
    const p = pedidos.find((x) => x.id === active.id);
    if (p && over) mover(p, over.id as EtapaPedido);
  };
  const abrir = (id: number) => {
    if (Date.now() - soltouEm.current < 250) return;
    router.push(`/painel/pedidos/${id}`);
  };

  const atrasados = pedidos.filter((p) => atrasado(p.prazo) && ETAPAS_EM_ANDAMENTO.includes(p.etapa)).length;
  const emAndamento = pedidos.filter((p) => ETAPAS_EM_ANDAMENTO.includes(p.etapa));

  return (
    <main className="w-full pb-20">
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8">
        <PageHeader
          title="Pedidos"
          count={pedidos.filter((p) => p.etapa !== "entregue" && p.etapa !== "cancelado").length}
          subtitle={emAndamento.length ? `${emAndamento.length} em andamento, ${reais(emAndamento.reduce((s, p) => s + p.total, 0))} a entregar.` : "Nenhum pedido em andamento."}
        />
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-xs">
            <Icon name="search" className="pointer-events-none absolute left-2.5 size-[18px] text-[var(--ink-faint)]" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pedido ou cliente" aria-label="Buscar pedidos" className={BUSCA} />
          </label>
          <button type="button" onClick={() => setSo(so === "andamento" ? "" : "andamento")} className={chip(so === "andamento")}>
            Em andamento
          </button>
          <button type="button" onClick={() => setSo(so === "atrasados" ? "" : "atrasados")} className={chip(so === "atrasados")}>
            Atrasados{atrasados ? ` · ${atrasados}` : ""}
          </button>
        </div>
      </div>

      {!pedidos.length ? (
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Empty>
            Nenhum pedido ainda. <Link href="/painel/pedidos/novo" className="underline underline-offset-2">Anote o primeiro</Link>.
          </Empty>
        </div>
      ) : vista === "lista" ? (
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 sm:px-8">
          {ETAPAS_PEDIDO.map(({ value, label }) => {
            const grupo = visiveis.filter((p) => p.etapa === value);
            if (!grupo.length) return null;
            return (
              <section key={value} aria-label={label}>
                <header className="flex h-9 items-center gap-2">
                  <StatusDot status={value} />
                  <h2 className={`${LABEL} !text-[var(--foreground)]`}>{label}</h2>
                  <span className="text-[12px] tabular-nums text-[var(--ink-faint)]">{grupo.length}</span>
                </header>
                <div className="card divide-y divide-[var(--line)] overflow-hidden">
                  {grupo.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--hover)]">
                      <Link href={`/painel/pedidos/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="hidden w-10 flex-none text-[12.5px] tabular-nums text-[var(--ink-faint)] sm:block">#{p.numero}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-medium">{p.titulo}</span>
                          <span className="block truncate text-[12px] text-[var(--ink-faint)]">
                            <span className="sm:hidden">
                              #{p.numero} · {reais(p.total)}
                              {p.prazo ? ` · ${diaCurto(p.prazo)}` : ""}
                              {p.cliente ? " · " : ""}
                            </span>
                            {[p.cliente?.nome, p.resumo !== p.titulo ? p.resumo : ""].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <span className={`hidden w-20 flex-none text-[12.5px] tabular-nums sm:block ${atrasado(p.prazo) && ETAPAS_EM_ANDAMENTO.includes(p.etapa) ? "text-[var(--late)]" : "text-[var(--ink-soft)]"}`}>{diaCurto(p.prazo)}</span>
                        <span className="hidden w-24 flex-none text-right text-[13.5px] tabular-nums sm:block">{reais(p.total)}</span>
                      </Link>
                      <StatusSelect kind="pedido" label="Etapa" value={p.etapa} onChange={(etapa) => mover(p, etapa as EtapaPedido)} />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
          {!visiveis.length ? <Empty>Nenhum pedido com esses filtros.</Empty> : null}
        </div>
      ) : (
        <DndContext sensors={sensors} accessibility={ACESSIBILIDADE} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setErguido(null)}>
          <div data-tour="quadro" className="no-bar mx-auto flex max-w-[1680px] snap-x snap-mandatory items-start gap-1.5 overflow-x-auto scroll-px-5 px-5 sm:scroll-px-8 sm:px-8">
            {ETAPAS_PEDIDO.map(({ value, label }) => (
              <Coluna
                key={value}
                etapa={value}
                label={label}
                pedidos={visiveis.filter((p) => p.etapa === value)}
                dobrada={dobradas.includes(value)}
                onDobrar={() => setDobradas((d) => (d.includes(value) ? d.filter((x) => x !== value) : [...d, value]))}
                onAbrir={abrir}
                arrastando={erguido !== null}
              />
            ))}
            <div aria-hidden="true" className="w-px flex-none" />
          </div>
          <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }}>{erguido ? <Cartao p={erguido} erguido /> : null}</DragOverlay>
        </DndContext>
      )}
    </main>
  );
}
