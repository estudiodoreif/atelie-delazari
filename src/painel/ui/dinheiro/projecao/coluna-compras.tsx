"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "@/painel/ui/dinheiro/simbolos";
import { useEffect, useId, useMemo, useOptimistic, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { usePainelLancar, type Edicao } from "@/painel/ui/dinheiro/lancar/contexto";
import { desfazerMudancaDeMes, excluirItem, levarParaOutroMes, reordenarLancamentos } from "@/painel/dinheiro/dados/acoes";
import { ordenarPorEscolha } from "@/painel/ui/dinheiro/mes/ordem";
import { formatarNumero, mesLongo } from "@/painel/dinheiro/lib/formato";
import { CelulaCompra, type Situacao } from "./celula-item";

export type CompraNaColuna = {
  id: string;
  descricao: string;
  valor: number;
  situacao: Situacao;
  parcela?: { numero: number; total: number };
  edicao?: Edicao;
  /** Lançamento avulso ou parcela: pode mudar de posição. Ajustes ficam no fim. */
  reordenavel: boolean;
  ordem?: number;
};

export type ColunaDoMes = {
  mes: string;
  /** Classes da célula do mês (bordas e o verde do mês vigente). */
  classe: string;
  itens: CompraNaColuna[];
};

const COLUNA = "mes:";

type Arrasto = { id: string; de: string; para: string; ponteiro: boolean };

/**
 * As compras avulsas de um bloco (Débito ou a fatura de um cartão) na visão geral: uma célula por mês, como as colunas
 * da planilha. Arrastar pela alça, no mesmo mês, muda a ordem. Levar para a coluna de outro mês muda o lançamento de
 * mês; com Alt (Option, no Mac) apertado ao soltar, faz uma cópia lá (pedido de 09/10/2026). Os dois têm Desfazer.
 * Parcelas mudam de mês pelo parcelamento (RM51), todas juntas: a tela aponta para ele.
 */
export function ComprasDosMeses({ colunas }: { colunas: ColunaDoMes[] }) {
  const avisar = useAvisar();
  const { abrir } = usePainelLancar();
  const idDnd = useId();
  // A ordem e os meses vêm do servidor; durante um pedido, a tela já mostra o resultado esperado e volta sozinha ao
  // que o servidor responder (ou ao de antes, se der erro).
  const doServidor = useMemo(() => new Map(colunas.map((c) => [c.mes, ordenarPorEscolha(c.itens.filter((i) => i.reordenavel))])), [colunas]);
  const [ordens, mostrar] = useOptimistic(doServidor, (_atual, nova: Map<string, CompraNaColuna[]>) => nova);
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);
  const [copiando, setCopiando] = useState(false);
  const [, iniciar] = useTransition();
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const mesDoItem = new Map([...ordens].flatMap(([mes, lista]) => lista.map((i) => [i.id, mes] as const)));
  const mesDoAlvo = (id: UniqueIdentifier) => (String(id).startsWith(COLUNA) ? String(id).slice(COLUNA.length) : mesDoItem.get(String(id)));
  const item = (id: UniqueIdentifier) => ordens.get(mesDoItem.get(String(id)) ?? "")?.find((i) => i.id === id);
  const nome = (id: UniqueIdentifier) => item(id)?.descricao ?? "compra";
  const posicao = (id: UniqueIdentifier) => (ordens.get(mesDoItem.get(String(id)) ?? "")?.findIndex((i) => i.id === id) ?? -1) + 1;
  const quantos = (id: UniqueIdentifier) => ordens.get(mesDoItem.get(String(id)) ?? "")?.length ?? 0;

  // Alt durante o arrasto: duplica em vez de mover. Lido a cada tecla e a cada movimento, até soltar.
  const arrastando = arrasto !== null;
  useEffect(() => {
    if (!arrastando) return;
    const ler = (e: KeyboardEvent | PointerEvent) => setCopiando(e.altKey);
    window.addEventListener("keydown", ler);
    window.addEventListener("keyup", ler);
    window.addEventListener("pointermove", ler);
    return () => {
      window.removeEventListener("keydown", ler);
      window.removeEventListener("keyup", ler);
      window.removeEventListener("pointermove", ler);
    };
  }, [arrastando]);

  // Com o ponteiro, a coluna sob ele decide o mês; no mesmo mês, a compra mais próxima decide a posição.
  // Pelo teclado, as setas andam de compra em compra, também para os lados.
  const deteccao: CollisionDetection = (args) => {
    const itens = args.droppableContainers.filter((c) => !String(c.id).startsWith(COLUNA));
    if (!args.pointerCoordinates) return closestCenter({ ...args, droppableContainers: itens });
    const de = mesDoItem.get(String(args.active.id));
    const sob = pointerWithin({ ...args, droppableContainers: args.droppableContainers.filter((c) => String(c.id).startsWith(COLUNA)) });
    const mes = sob[0] ? mesDoAlvo(sob[0].id) : de;
    if (mes !== de) return sob;
    return closestCenter({ ...args, droppableContainers: itens.filter((c) => mesDoItem.get(String(c.id)) === de) });
  };

  function aoComecar({ active, activatorEvent }: DragStartEvent) {
    const de = mesDoItem.get(String(active.id))!;
    setCopiando(activatorEvent instanceof MouseEvent && activatorEvent.altKey);
    setArrasto({ id: String(active.id), de, para: de, ponteiro: !(activatorEvent instanceof KeyboardEvent) });
  }

  function aoPassar({ over }: DragOverEvent) {
    const para = over ? mesDoAlvo(over.id) : undefined;
    setArrasto((a) => (a ? { ...a, para: para ?? a.de } : a));
  }

  function aoSoltar({ active, over }: DragEndEvent) {
    const copiar = copiando;
    setArrasto(null);
    setCopiando(false);
    const de = mesDoItem.get(String(active.id));
    const para = over ? mesDoAlvo(over.id) : undefined;
    if (!over || !de || !para) return;
    if (para === de) {
      if (active.id !== over.id && !String(over.id).startsWith(COLUNA)) reordenar(de, posicao(active.id) - 1, posicao(over.id) - 1);
      return;
    }
    const compra = item(active.id)!;
    if (compra.edicao?.origem !== "lancamento") {
      avisar({
        texto: "Parcelas mudam de mês todas juntas: em Editar parcelamento, mude a fatura da primeira.",
        acao: compra.edicao ? { rotulo: "Abrir", executar: () => abrir({ edicao: compra.edicao! }) } : undefined,
      });
      return;
    }
    levar(compra, de, para, copiar);
  }

  function reordenar(mes: string, de: number, para: number) {
    const nova = arrayMove(ordens.get(mes)!, de, para);
    iniciar(async () => {
      mostrar(new Map(ordens).set(mes, nova));
      const r = await reordenarLancamentos({ ids: nova.map((i) => i.id) });
      if (!r.ok) avisar({ texto: "Não foi possível salvar a nova ordem. Tente de novo.", tipo: "erro" });
    });
  }

  function levar(compra: CompraNaColuna, de: string, para: string, copiar: boolean) {
    // Na tela já, antes da resposta; a projeção recalculada chega logo depois.
    const nova = new Map(ordens);
    if (!copiar) nova.set(de, (nova.get(de) ?? []).filter((i) => i.id !== compra.id));
    nova.set(para, [...(nova.get(para) ?? []), { ...compra, id: copiar ? `copia-${compra.id}` : compra.id, edicao: copiar ? undefined : compra.edicao }]);
    iniciar(async () => {
      mostrar(nova);
      const r = await levarParaOutroMes({ id: compra.id, mes: para, copiar });
      if (!r.ok) return avisar({ texto: r.erro, tipo: "erro" });
      const { id, antes: linha } = r.dados;
      avisar({
        texto: copiar ? `${compra.descricao} duplicado em ${mesLongo(para)}.` : `${compra.descricao} foi para ${mesLongo(para)}.`,
        acao: {
          rotulo: "Desfazer",
          executar: async () => {
            const d = copiar ? await excluirItem({ origem: "lancamento", id }) : await desfazerMudancaDeMes(linha);
            if (!d.ok) avisar({ texto: d.erro, tipo: "erro" });
          },
        },
      });
    });
  }

  return (
    <DndContext
      id={idDnd}
      sensors={sensores}
      collisionDetection={deteccao}
      onDragStart={aoComecar}
      onDragOver={aoPassar}
      onDragEnd={aoSoltar}
      onDragCancel={() => {
        setArrasto(null);
        setCopiando(false);
      }}
      accessibility={{
        // As mensagens para leitores de tela ficam fora da tabela (um div dentro de uma linha não vale).
        container: typeof document === "undefined" ? undefined : document.body,
        screenReaderInstructions: {
          draggable:
            "Para mudar a ordem ou o mês, aperte espaço, mova com as setas e aperte espaço de novo para soltar. Para os lados, vai para outro mês. Esc cancela. Para duplicar, abra o lançamento e use Duplicar.",
        },
        announcements: {
          onDragStart: ({ active }) => `${nome(active.id)} pega, em ${mesLongo(mesDoItem.get(String(active.id)) ?? "")}.`,
          onDragOver: ({ active, over }) => {
            if (!over) return undefined;
            const para = mesDoAlvo(over.id);
            if (para && para !== mesDoItem.get(String(active.id))) return `${nome(active.id)} sobre ${mesLongo(para)}. Solte para levar para lá.`;
            return `${nome(active.id)} na posição ${posicao(over.id)} de ${quantos(over.id)}.`;
          },
          onDragEnd: ({ active, over }) => (over ? `${nome(active.id)} solta.` : `${nome(active.id)} voltou ao lugar.`),
          onDragCancel: ({ active }) => `Cancelado. ${nome(active.id)} voltou ao lugar.`,
        },
      }}
    >
      {colunas.map((c) => (
        <CelulaDoMes
          key={c.mes}
          coluna={c}
          ordem={ordens.get(c.mes) ?? []}
          soltavel={Boolean(arrasto?.ponteiro)}
          alvo={arrasto !== null && arrasto.para === c.mes && arrasto.de !== c.mes}
        />
      ))}
      {/* A compra que acompanha o ponteiro, fora da tabela (um div dentro de uma linha não vale), com o que vai
          acontecer ao soltar noutro mês. */}
      {arrasto
        ? createPortal(
            <DragOverlay dropAnimation={null}>
              <CompraFlutuante item={item(arrasto.id)} destino={arrasto.para !== arrasto.de ? (copiando ? "Duplicar" : "Mover") : undefined} />
            </DragOverlay>,
            document.body,
          )
        : null}
    </DndContext>
  );
}

function CelulaDoMes({ coluna, ordem, soltavel, alvo }: { coluna: ColunaDoMes; ordem: CompraNaColuna[]; soltavel: boolean; alvo: boolean }) {
  // A célula inteira recebe a compra vinda de outro mês, mesmo vazia. Só com o ponteiro: pelo teclado, as setas
  // andam de compra em compra.
  const { setNodeRef } = useDroppable({ id: `${COLUNA}${coluna.mes}`, disabled: !soltavel });
  const fixos = coluna.itens.filter((i) => !i.reordenavel);
  const rotulo = mesLongo(coluna.mes);
  return (
    <td ref={setNodeRef} className={`${coluna.classe} ${alvo ? "bg-verde-claro shadow-[inset_0_0_0_2px_var(--tinta)]" : ""}`}>
      <div className="min-h-8 py-0.5">
        <SortableContext items={ordem.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          {ordem.map((i) => (
            <LinhaCompra key={i.id} item={i} chaveMes={rotulo} />
          ))}
        </SortableContext>
        {fixos.map((i) => (
          <div key={i.id} className="flex items-center">
            <span aria-hidden className="w-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <CelulaCompra chave={`${rotulo}:${i.id}`} descricao={i.descricao} valor={i.valor} situacao={i.situacao} parcela={i.parcela} edicao={i.edicao} />
            </div>
          </div>
        ))}
      </div>
    </td>
  );
}

function LinhaCompra({ item, chaveMes }: { item: CompraNaColuna; chaveMes: string }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const ehLancamento = item.edicao?.origem === "lancamento";
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // Enquanto a cópia flutua, o lugar de origem fica marcado.
      className={`group relative flex items-center bg-inherit ${isDragging ? "opacity-40" : ""}`}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Arrastar ${item.descricao} para mudar a ordem${ehLancamento ? " ou o mês" : ""}`}
        title={ehLancamento ? "Arraste para mudar a ordem ou o mês. Com Alt (Option, no Mac) apertado, duplica." : "Arraste para mudar a ordem."}
        className={`grid h-7 w-6 shrink-0 touch-none place-items-center rounded-[3px] text-cinza hover:bg-papel hover:text-tinta pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100 ${
          isDragging ? "cursor-grabbing opacity-100" : "cursor-grab"
        }`}
      >
        <GripVertical aria-hidden className="size-3.5" />
      </button>
      <div className="min-w-0 flex-1">
        <CelulaCompra chave={`${chaveMes}:${item.id}`} descricao={item.descricao} valor={item.valor} situacao={item.situacao} parcela={item.parcela} edicao={item.edicao} />
      </div>
    </div>
  );
}

function CompraFlutuante({ item, destino }: { item?: CompraNaColuna; destino?: "Duplicar" | "Mover" }) {
  if (!item) return null;
  return (
    <div className={`relative flex min-h-7 cursor-grabbing items-center gap-1.5 bg-papel py-0.5 pr-2 pl-7 text-sm shadow-[0_0_0_2px_var(--tinta)] ${destino === "Duplicar" ? "cursor-copy" : ""}`}>
      <span className="min-w-0 flex-1 truncate text-grafite">
        {item.descricao}
        {item.parcela ? <span className="numero ml-1 text-cinza">{`${item.parcela.numero}/${item.parcela.total}`}</span> : null}
      </span>
      <span className="numero shrink-0">{formatarNumero(item.valor)}</span>
      {destino ? (
        <span className="absolute -top-3 right-1 bg-tinta px-1.5 py-0.5 text-xs leading-none font-semibold text-papel">{destino}</span>
      ) : null}
    </div>
  );
}
