"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "@/painel/ui/dinheiro/simbolos";
import { useId, useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { reordenarLancamentos } from "@/painel/dinheiro/dados/acoes";
import { Item, type ItemVisivel } from "./item";
import { ordenarPorEscolha } from "./ordem";

/**
 * Compras de um bloco (débito ou fatura), na ordem que a pessoa escolher, sem mexer na data.
 * Arrastar pela alça: mouse, toque (segurar e arrastar) ou teclado (espaço, setas, espaço).
 * A ordem é salva ao soltar. Compras avulsas e parcelas se misturam; ajustes ficam no fim.
 */
export function ListaCompras({ itens }: { itens: ItemVisivel[] }) {
  const avisar = useAvisar();
  const fixos = itens.filter((i) => !i.reordenavel);
  const [ordem, setOrdem] = useState(() => ordenarPorEscolha(itens.filter((i) => i.reordenavel)));
  const [, iniciar] = useTransition();
  // ID estável entre servidor e navegador (evita descompasso de hidratação no aria-describedby do dnd-kit).
  const idDnd = useId();
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    // No toque, segurar um instante antes de arrastar, para a página continuar rolando normalmente.
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const nome = (id: string | number) => ordem.find((i) => i.id === id)?.descricao ?? "compra";

  function aoSoltar({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const anterior = ordem;
    const de = ordem.findIndex((i) => i.id === active.id);
    const para = ordem.findIndex((i) => i.id === over.id);
    const nova = arrayMove(ordem, de, para);
    setOrdem(nova);
    iniciar(async () => {
      const r = await reordenarLancamentos({ ids: nova.map((i) => i.id) });
      if (!r.ok) {
        setOrdem(anterior);
        avisar({ texto: "Não foi possível salvar a nova ordem. Tente de novo.", tipo: "erro" });
      }
    });
  }

  return (
    <ul className="divide-y divide-linha">
      <DndContext
        id={idDnd}
        sensors={sensores}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        onDragEnd={aoSoltar}
        accessibility={{
          screenReaderInstructions: {
            draggable: "Para reorganizar, aperte espaço, mova com as setas para cima e para baixo e aperte espaço de novo para soltar. Esc cancela.",
          },
          announcements: {
            onDragStart: ({ active }) => `${nome(active.id)} pega. Posição ${ordem.findIndex((i) => i.id === active.id) + 1} de ${ordem.length}.`,
            onDragOver: ({ active, over }) =>
              over ? `${nome(active.id)} na posição ${ordem.findIndex((i) => i.id === over.id) + 1} de ${ordem.length}.` : undefined,
            onDragEnd: ({ active, over }) =>
              over ? `${nome(active.id)} solta na posição ${ordem.findIndex((i) => i.id === over.id) + 1}. Ordem salva.` : `${nome(active.id)} solta.`,
            onDragCancel: ({ active }) => `Reorganização cancelada. ${nome(active.id)} voltou ao lugar.`,
          },
        }}
      >
        <SortableContext items={ordem.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          {ordem.map((i) => (
            <LinhaArrastavel key={i.id} item={i} podeArrastar={ordem.length > 1} />
          ))}
        </SortableContext>
      </DndContext>
      {fixos.map((i) => (
        <Item key={i.id} item={i} alca={ordem.length > 1 ? <span aria-hidden className="w-8 shrink-0" /> : undefined} />
      ))}
    </ul>
  );
}

function LinhaArrastavel({ item, podeArrastar }: { item: ItemVisivel; podeArrastar: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const alca = podeArrastar ? (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`Arrastar para reorganizar ${item.descricao}`}
      className={`-ml-1 grid h-11 w-8 shrink-0 touch-none place-items-center rounded-controle text-cinza hover:bg-nevoa hover:text-tinta ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
    >
      <GripVertical aria-hidden className="size-4" />
    </button>
  ) : undefined;
  return (
    <Item
      item={item}
      alca={alca}
      liRef={setNodeRef}
      liStyle={{ transform: CSS.Transform.toString(transform), transition }}
      arrastando={isDragging}
    />
  );
}
