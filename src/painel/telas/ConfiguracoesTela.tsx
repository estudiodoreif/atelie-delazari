"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import PageHeader from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { emitChange } from "@/painel/ui/events";
import { Campo, Cartao, CampoNumero, INPUT, TEXTAREA } from "@/painel/ui/campos";
import { salvarLoja } from "@/painel/acoes";

// Os dados da loja que o site usa: o WhatsApp para onde vão os pedidos, os contatos do rodapé, o desconto
// do kit e as mensagens prontas que o site escreve no WhatsApp. Uma tela, um botão de salvar.

type Loja = Record<string, string | number | null>;

const MENSAGENS: { campo: string; rotulo: string; dica: string }[] = [
  { campo: "msgGeral", rotulo: "Geral (menu, topo, rodapé)", dica: "Quando a pessoa chama sem escolher peça." },
  { campo: "msgPronta", rotulo: "Peça a pronta entrega", dica: "Use {produto}, {madeira} e {preco}." },
  { campo: "msgEncomenda", rotulo: "Peça sob encomenda", dica: "Use {produto}, {madeira} e {prazo}." },
  { campo: "msgEsgotado", rotulo: "Peça esgotada (avise-me)", dica: "Use {produto}." },
  { campo: "msgDestaque", rotulo: "Peça em destaque", dica: "Use {produto} e {madeira}." },
  { campo: "msgKit", rotulo: "Kit montado", dica: "Use {lista}: as peças escolhidas, uma por linha." },
  { campo: "msgKitVazio", rotulo: "Kit ainda sem peças", dica: "Quando a pessoa chama antes de escolher." },
  { campo: "msgKitDesconto", rotulo: "Frase do desconto do kit", dica: "Entra no fim da mensagem quando o kit chega ao mínimo. Use {minimo}." },
];

const EXEMPLO: Record<string, string> = { "{produto}": "Tábua de Corte", "{madeira}": "madeira nogueira", "{preco}": "R$ 189,90", "{prazo}": "20 dias", "{lista}": "• Tábua de Corte\n• Saleiro", "{minimo}": "3" };
const exemplo = (texto: string) => texto.replace(/\{\w+\}/g, (m) => EXEMPLO[m] ?? m);

export default function ConfiguracoesTela({ loja: inicial }: { loja: Loja }) {
  const [loja, setLoja] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [foco, setFoco] = useState("msgPronta");
  const toast = useToast();
  const router = useRouter();
  const mudou = useMemo(() => JSON.stringify(loja) !== JSON.stringify(inicial), [loja, inicial]);
  const set = (campo: string, valor: string | number | null) => setLoja((a) => ({ ...a, [campo]: valor }));
  const texto = (campo: string) => String(loja[campo] ?? "");

  const salvar = async () => {
    const numero = texto("whatsapp").replace(/\D/g, "");
    if (numero.length < 12) return toast({ text: "O WhatsApp precisa do 55 e do DDD: 5547991869689.", tone: "error" });
    setOcupado(true);
    try {
      await salvarLoja({ ...loja, whatsapp: numero });
      emitChange();
      toast({ text: "Loja salva. O site já mostra." });
      router.refresh();
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : "Não foi possível salvar.", tone: "error" });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-28 sm:px-8">
      <PageHeader title="Configurações" subtitle="Contatos, kit e as mensagens que o site escreve no WhatsApp." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          <Cartao titulo="Contato">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="WhatsApp dos pedidos" dica="Só números, com 55 e DDD.">
                <input value={texto("whatsapp")} onChange={(e) => set("whatsapp", e.target.value)} inputMode="tel" className={INPUT} />
              </Campo>
              <Campo label="Telefone (como aparece no site)">
                <input value={texto("telefone")} onChange={(e) => set("telefone", e.target.value)} className={INPUT} />
              </Campo>
              <Campo label="E-mail">
                <input value={texto("email")} onChange={(e) => set("email", e.target.value)} type="email" className={INPUT} />
              </Campo>
              <Campo label="Cidade">
                <input value={texto("cidade")} onChange={(e) => set("cidade", e.target.value)} className={INPUT} />
              </Campo>
              <Campo label="Instagram (link)">
                <input value={texto("instagram")} onChange={(e) => set("instagram", e.target.value)} className={INPUT} />
              </Campo>
              <Campo label="Facebook (link)">
                <input value={texto("facebook")} onChange={(e) => set("facebook", e.target.value)} className={INPUT} />
              </Campo>
            </div>
          </Cartao>
          <Cartao titulo="Monte seu kit">
            <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
              <Campo label="Peças para o desconto">
                <CampoNumero value={typeof loja.kitMinimo === "number" ? loja.kitMinimo : null} onChange={(v) => set("kitMinimo", v ?? 3)} min={2} sufixo="peças" />
              </Campo>
              <Campo label="Texto do desconto no site">
                <input value={texto("kitTexto")} onChange={(e) => set("kitTexto", e.target.value)} className={INPUT} />
              </Campo>
            </div>
          </Cartao>
          <Cartao titulo="Mensagens do WhatsApp">
            <div className="flex flex-col gap-4">
              {MENSAGENS.map((m) => (
                <Campo key={m.campo} label={m.rotulo} dica={m.dica}>
                  <textarea value={texto(m.campo)} onFocus={() => setFoco(m.campo)} onChange={(e) => set(m.campo, e.target.value)} className={`${TEXTAREA} min-h-20`} />
                </Campo>
              ))}
            </div>
          </Cartao>
        </div>
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-2 text-[12.5px] font-medium text-[var(--ink-soft)]">Como chega no WhatsApp</p>
          <div className="rounded-2xl bg-[#e7ddd3] p-4">
            <div className="ml-auto w-fit max-w-[90%] whitespace-pre-wrap rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-[13.5px] leading-snug text-[#111b21] shadow-sm">
              {exemplo(texto(foco)) || "…"}
            </div>
          </div>
          <p className="mt-2 text-[12px] text-[var(--ink-faint)]">{MENSAGENS.find((m) => m.campo === foco)?.rotulo}, com uma peça de exemplo.</p>
        </aside>
      </div>
      {mudou ? (
        <div className="fixed inset-x-3 bottom-[calc(var(--acima-da-barra)+8px)] z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-full bg-[var(--foreground)] py-2 pl-5 pr-2 text-[13.5px] text-[var(--background)] shadow-lg lg:bottom-6">
          Mudanças sem salvar
          <span className="flex items-center gap-1">
            <button type="button" onClick={() => setLoja(inicial)} className="h-9 rounded-full px-3 opacity-75 hover:opacity-100">
              Desfazer
            </button>
            <button type="button" onClick={salvar} disabled={ocupado} className="h-9 rounded-full bg-[var(--background)] px-4 font-medium text-[var(--foreground)]">
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          </span>
        </div>
      ) : null}
    </main>
  );
}
