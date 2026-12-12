"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { CampoNumero, CampoReais } from "@/painel/ui/campos";
import { BOTAO_CHEIO, Confirmar } from "@/painel/ui/Modal";
import { emitChange } from "@/painel/ui/events";
import { mudarProduto } from "@/painel/acoes";
import { reais } from "@/painel/formato";

type ProdutoDaConta = { id: number; nome: string; preco: number | null; foto: string | null };

/**
 * A calculadora de preço (12/12/2026). A conta da lição "Quanto cobrar por uma peça":
 *   custo = material + horas × valor da hora
 *   preço = custo × (1 + margem) ÷ (1 − taxa − imposto)
 * A taxa e o imposto saem do preço final, por isso dividem (entram "por dentro"). O valor da hora pode vir
 * pronto: (meta da casa + contas fixas do ateliê) ÷ horas de bancada no mês. Dinheiro em centavos.
 */
export default function CalculadoraPreco({ metaCasa, fixasDoAtelie, produtos }: { metaCasa: number | null; fixasDoAtelie: number; produtos: ProdutoDaConta[] }) {
  const toast = useToast();
  const [material, setMaterial] = useState<number | null>(null);
  const [horas, setHoras] = useState<number | null>(3);
  const [meta, setMeta] = useState<number | null>(metaCasa);
  const [fixas, setFixas] = useState<number | null>(fixasDoAtelie || null);
  const [horasMes, setHorasMes] = useState<number | null>(120);
  const [margem, setMargem] = useState<number | null>(30);
  const [taxa, setTaxa] = useState<number | null>(4);
  const [imposto, setImposto] = useState<number | null>(6);
  const [produtoId, setProdutoId] = useState<number | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [lista, setLista] = useState(produtos);

  const conta = useMemo(() => {
    const hora = horasMes ? Math.round(((meta ?? 0) + (fixas ?? 0)) / horasMes) : 0;
    const maoDeObra = Math.round((horas ?? 0) * hora);
    const custo = (material ?? 0) + maoDeObra;
    const comMargem = Math.round(custo * (1 + (margem ?? 0) / 100));
    const porDentro = 1 - ((taxa ?? 0) + (imposto ?? 0)) / 100;
    const preco = porDentro > 0 ? Math.round(comMargem / porDentro) : 0;
    // Arredonda para cima, no 0,90 mais perto (R$ 287,40 vira R$ 289,90), como os preços da loja.
    const redondo = preco ? Math.ceil((preco + 10) / 1000) * 1000 - 10 : 0;
    return { hora, maoDeObra, custo, margemValor: comMargem - custo, taxasValor: preco - comMargem, preco, redondo };
  }, [material, horas, meta, fixas, horasMes, margem, taxa, imposto]);

  const produto = lista.find((p) => p.id === produtoId) ?? null;
  const diferenca = produto?.preco != null && conta.redondo ? produto.preco - conta.redondo : null;

  const aplicar = async () => {
    if (!produto) return;
    setSalvando(true);
    try {
      await mudarProduto(produto.id, { preco: conta.redondo });
      setLista((l) => l.map((p) => (p.id === produto.id ? { ...p, preco: conta.redondo } : p)));
      emitChange();
      toast({ text: `${produto.nome} agora custa ${reais(conta.redondo)} no site` });
      setConfirmar(false);
    } catch {
      toast({ text: "Não foi possível salvar.", tone: "error" });
    } finally {
      setSalvando(false);
    }
  };

  const linha = "flex items-center justify-between gap-3 py-2 text-[14px]";

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-20 sm:px-8">
      <PageHeader title="Calcular preço" subtitle="Material, horas, os custos do ateliê e a margem: quanto a peça precisa custar para pagar tudo." />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Bloco titulo="A peça" numero={1}>
            <label className="block">
              <span className="text-[13px] font-medium">Comparar com uma peça da loja (opcional)</span>
              <select
                value={produtoId ?? ""}
                onChange={(e) => setProdutoId(e.target.value ? Number(e.target.value) : null)}
                className="mt-1 h-9 w-full rounded-[9px] border border-[var(--line)] bg-[var(--raised)] px-2.5 text-[14px] outline-none focus:border-[var(--foreground)]"
              >
                <option value="">Uma peça nova</option>
                {lista.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                    {p.preco != null ? ` · ${reais(p.preco)}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Rotulo texto="Material" dica="Madeira, óleo, cera, ferragem e embalagem desta peça.">
                <CampoReais value={material} onChange={setMaterial} />
              </Rotulo>
              <Rotulo texto="Horas de bancada nesta peça" dica="Do corte ao acabamento. Pode ser fração: 1,5.">
                <CampoNumero value={horas} onChange={setHoras} sufixo="h" />
              </Rotulo>
            </div>
          </Bloco>

          <Bloco titulo="O valor da sua hora" numero={2}>
            <p className="text-[13.5px] leading-relaxed text-[var(--ink-soft)]">
              O que o ateliê precisa pagar num mês, dividido pelas horas que você passa na bancada. {metaCasa ? "A meta da casa veio dos primeiros passos." : ""}
              {fixasDoAtelie ? " As contas fixas vieram das Finanças." : ""}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Rotulo texto="Meta da casa por mês" dica="O pró-labore.">
                <CampoReais value={meta} onChange={setMeta} />
              </Rotulo>
              <Rotulo texto="Contas fixas do ateliê" dica="Aluguel, luz, imposto…">
                <CampoReais value={fixas} onChange={setFixas} />
              </Rotulo>
              <Rotulo texto="Horas de bancada no mês" dica="Sem contar atender e postar.">
                <CampoNumero value={horasMes} onChange={setHorasMes} sufixo="h" />
              </Rotulo>
            </div>
            <p className="mt-3 text-[14px]">
              Sua hora vale <strong className="font-semibold tabular-nums">{reais(conta.hora)}</strong>
            </p>
          </Bloco>

          <Bloco titulo="Margem, taxas e imposto" numero={3}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Rotulo texto="Margem" dica="Para crescer e aguentar mês fraco. 20% a 40%.">
                <CampoNumero value={margem} onChange={setMargem} sufixo="%" />
              </Rotulo>
              <Rotulo texto="Taxa do cartão" dica="A da maquininha ou do link.">
                <CampoNumero value={taxa} onChange={setTaxa} sufixo="%" />
              </Rotulo>
              <Rotulo texto="Imposto" dica="O do seu regime (MEI paga fixo: 0%).">
                <CampoNumero value={imposto} onChange={setImposto} sufixo="%" />
              </Rotulo>
            </div>
          </Bloco>
        </div>

        <aside className="card p-5 xl:sticky xl:top-4" aria-live="polite">
          <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--ink-faint)]">Preço sugerido</p>
          <p className="serif mt-1 text-[52px] leading-none tabular-nums">{reais(conta.redondo)}</p>
          <p className="mt-1 text-[12.5px] text-[var(--ink-faint)]">A conta dá {reais(conta.preco)}; arredondado para cima.</p>
          <div className="mt-4 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            <div className={linha}>
              <span className="text-[var(--ink-soft)]">Material</span>
              <span className="tabular-nums">{reais(material ?? 0)}</span>
            </div>
            <div className={linha}>
              <span className="text-[var(--ink-soft)]">Mão de obra ({(horas ?? 0).toLocaleString("pt-BR")} h)</span>
              <span className="tabular-nums">{reais(conta.maoDeObra)}</span>
            </div>
            <div className={linha}>
              <span className="text-[var(--ink-soft)]">Margem</span>
              <span className="tabular-nums">{reais(conta.margemValor)}</span>
            </div>
            <div className={linha}>
              <span className="text-[var(--ink-soft)]">Taxa e imposto</span>
              <span className="tabular-nums">{reais(conta.taxasValor)}</span>
            </div>
          </div>
          {produto ? (
            <div className="mt-4 rounded-[10px] bg-[var(--panel)] p-3 text-[13.5px]">
              <p>
                {produto.nome} está a <strong className="font-semibold tabular-nums">{produto.preco != null ? reais(produto.preco) : "sem preço"}</strong>.
              </p>
              {diferenca != null ? (
                <p className="mt-1 text-[var(--ink-soft)]">
                  {diferenca >= 0 ? `Cobre a conta, com ${reais(diferenca)} de folga.` : `Fica ${reais(-diferenca)} abaixo do que a peça precisa.`}
                </p>
              ) : null}
              {conta.redondo && produto.preco !== conta.redondo ? (
                <button type="button" className={`${BOTAO_CHEIO} mt-3 w-full`} onClick={() => setConfirmar(true)}>
                  Usar {reais(conta.redondo)} no site
                </button>
              ) : null}
            </div>
          ) : null}
          <Link href="/painel/dinheiro/aprender/preco" className="mt-4 inline-flex items-center gap-1 text-[13px] underline underline-offset-4">
            <Icon name="description" className="size-4" /> Ler a lição sobre preço
          </Link>
        </aside>
      </div>

      <Confirmar
        aberto={confirmar}
        titulo="Trocar o preço no site?"
        texto={produto ? `${produto.nome} passa de ${produto.preco != null ? reais(produto.preco) : "sem preço"} para ${reais(conta.redondo)}. Os pedidos já anotados continuam com o preço antigo.` : ""}
        confirmar="Trocar o preço"
        perigo={false}
        ocupado={salvando}
        aoConfirmar={aplicar}
        aoCancelar={() => setConfirmar(false)}
      />
    </main>
  );
}

function Bloco({ titulo, numero, children }: { titulo: string; numero: number; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 flex items-center gap-2.5 text-[15px] font-semibold">
        <span className="flex size-6 items-center justify-center rounded-full bg-[var(--foreground)] text-[12px] text-[var(--background)]">{numero}</span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Rotulo({ texto, dica, children }: { texto: string; dica?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[13px] font-medium">{texto}</span>
      <span className="mt-1 block">{children}</span>
      {dica ? <span className="mt-1 block text-[12px] text-[var(--ink-faint)]">{dica}</span> : null}
    </label>
  );
}
