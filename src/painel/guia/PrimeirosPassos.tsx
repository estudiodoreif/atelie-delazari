"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import Icon from "@/painel/ui/Icon";
import { BOTAO_CHEIO, BOTAO_VAZIO, Modal } from "@/painel/ui/Modal";
import { CampoReais, INPUT } from "@/painel/ui/campos";
import { StatusSelect } from "@/painel/ui/StatusDot";
import { useToast } from "@/painel/ui/Toasts";
import { mudarProduto, salvarLoja } from "@/painel/acoes";
import { reais } from "@/painel/formato";
import type { Situacao } from "@/painel/opcoes";
import type { ProdutoLinha } from "@/painel/types";
import { criarPedidoDeExemplo, marcarPasso, salvarFixas, salvarGuia, salvarMetaCasa, type EstadoDosPassos } from "./acoes";
import { ABRIR_GUIA, FIXAS_SUGERIDAS, PASSOS, type PassoId, type PedidoDoGuia } from "./conteudo";

/**
 * Os primeiros passos, no Hoje (12/12/2026): sete tarefas curtas que configuram o painel com a pessoa. Cada uma
 * abre numa janela e faz a configuração ali mesmo. A lista some quando tudo está feito (ou se a pessoa dispensar);
 * o ⌘K traz de volta.
 */
export default function PrimeirosPassos({ estado, produtos }: { estado: EstadoDosPassos; produtos: ProdutoLinha[] }) {
  const router = useRouter();
  const [aberto, setAberto] = useState<PassoId | null>(null);
  const [dispensado, setDispensado] = useState(estado.dispensados);
  const feitos = PASSOS.filter((p) => estado.feitos[p.id]).length;
  const tudo = feitos === PASSOS.length;
  const proximo = PASSOS.find((p) => !estado.feitos[p.id]);

  // ⌘K "Primeiros passos" (com #primeiros-passos) e pedidos de um passo vindos de outras telas.
  useEffect(() => {
    if (window.location.hash === "#primeiros-passos") setDispensado(false);
    function ouvir(e: Event) {
      const p = (e as CustomEvent<PedidoDoGuia>).detail;
      if (p.tipo === "passo") {
        setDispensado(false);
        setAberto(p.passo);
      }
    }
    window.addEventListener(ABRIR_GUIA, ouvir);
    return () => window.removeEventListener(ABRIR_GUIA, ouvir);
  }, []);

  const concluir = () => {
    setAberto(null);
    router.refresh();
  };

  if (tudo || dispensado) return null;

  return (
    <section id="primeiros-passos" data-tour="primeiros-passos" aria-labelledby="titulo-passos" className="card mb-10 overflow-hidden">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 px-5 pt-5">
        <div className="min-w-0 flex-1">
          <h2 id="titulo-passos" className="serif text-[26px] leading-none">
            Primeiros passos
          </h2>
          <p className="mt-1.5 text-[13.5px] text-[var(--ink-soft)]">
            {feitos} de {PASSOS.length} feitos{proximo ? ` · próximo: ${proximo.titulo.charAt(0).toLowerCase()}${proximo.titulo.slice(1)}` : ""}
          </p>
        </div>
        <button
          type="button"
          className="text-[12.5px] text-[var(--ink-faint)] underline-offset-4 hover:underline"
          onClick={() => {
            setDispensado(true);
            salvarGuia({ passosDispensados: true }).catch(() => undefined);
          }}
        >
          Esconder a lista
        </button>
      </div>
      <div className="mx-5 mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--pill)]" aria-hidden>
        <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-500" style={{ width: `${(feitos / PASSOS.length) * 100}%` }} />
      </div>
      <ol className="mt-3 divide-y divide-[var(--line)] border-t border-[var(--line)]">
        {PASSOS.map((p, n) => {
          const feito = Boolean(estado.feitos[p.id]);
          return (
            <li key={p.id}>
              <button type="button" onClick={() => setAberto(p.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-[var(--hover)]">
                <span
                  className={`flex size-7 flex-none items-center justify-center rounded-full text-[12.5px] font-medium ${
                    feito ? "bg-[var(--foreground)] text-[var(--background)]" : "ring-1 ring-[var(--line)] text-[var(--ink-soft)]"
                  }`}
                >
                  {feito ? <Icon name="check" className="size-4" /> : n + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[14.5px] ${feito ? "text-[var(--ink-soft)] line-through decoration-[var(--line)]" : "font-medium"}`}>{p.titulo}</span>
                  <span className="block truncate text-[12.5px] text-[var(--ink-faint)]">{p.resumo}</span>
                </span>
                <span className="hidden flex-none text-[12px] text-[var(--ink-faint)] sm:block">{feito ? "Feito" : `${p.minutos} min`}</span>
                <Icon name="chevron_right" className="size-4 flex-none text-[var(--ink-faint)]" />
              </button>
            </li>
          );
        })}
      </ol>

      <PassoWhatsapp aberto={aberto === "whatsapp"} numero={estado.whatsapp} aoFechar={() => setAberto(null)} aoConcluir={concluir} />
      <PassoProdutos aberto={aberto === "produtos"} produtos={produtos} aoFechar={() => setAberto(null)} aoConcluir={concluir} />
      <PassoPedido aberto={aberto === "pedido"} aoFechar={() => setAberto(null)} />
      <PassoFinancas aberto={aberto === "financas"} feito={estado.temFinancas} aoFechar={() => setAberto(null)} />
      <PassoFixas aberto={aberto === "fixas"} temFinancas={estado.temFinancas} aoFechar={() => setAberto(null)} aoConcluir={concluir} aoIrParaFinancas={() => setAberto("financas")} />
      <PassoMeta aberto={aberto === "meta"} inicial={estado.metaCasa} aoFechar={() => setAberto(null)} aoConcluir={concluir} />
      <PassoLicao aberto={aberto === "licao"} aoFechar={() => setAberto(null)} aoConcluir={concluir} />
    </section>
  );
}

type Janela = { aberto: boolean; aoFechar: () => void };

function Rodape({ children }: { children: React.ReactNode }) {
  return <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">{children}</div>;
}

const TEXTO = "text-[14px] leading-relaxed text-[var(--ink-soft)]";

function PassoWhatsapp({ aberto, numero, aoFechar, aoConcluir }: Janela & { numero: string; aoConcluir: () => void }) {
  const [valor, setValor] = useState(numero);
  const [salvando, iniciar] = useTransition();
  const toast = useToast();
  const digitos = valor.replace(/\D/g, "");
  const valido = digitos.length >= 12 && digitos.startsWith("55");
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="O WhatsApp da loja">
      <p className={TEXTO}>
        Todo botão do site abre uma conversa com este número, já com a peça escrita na mensagem. Confira se é o celular que você atende.
      </p>
      <label className="mt-4 block text-[12.5px] font-medium">
        WhatsApp, com 55 e DDD
        <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="tel" className={`${INPUT} mt-1`} placeholder="5547999999999" />
      </label>
      {valido ? (
        <a href={`https://wa.me/${digitos}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[13px] underline underline-offset-4">
          Testar: abrir uma conversa com este número <Icon name="arrow_outward" className="size-3.5" />
        </a>
      ) : (
        <p className="mt-2 text-[13px] text-[var(--late)]">Só números: 55, o DDD e o celular. Exemplo: 5547999999999.</p>
      )}
      <p className="mt-3 text-[13px] text-[var(--ink-faint)]">
        As mensagens prontas de cada botão ficam em{" "}
        <Link href="/painel/loja/configuracoes" className="underline underline-offset-4">
          Loja › Configurações
        </Link>
        .
      </p>
      <Rodape>
        <button type="button" className={BOTAO_VAZIO} onClick={aoFechar}>
          Depois
        </button>
        <button
          type="button"
          className={BOTAO_CHEIO}
          disabled={!valido || salvando}
          onClick={() =>
            iniciar(async () => {
              try {
                if (digitos !== numero.replace(/\D/g, "")) await salvarLoja({ whatsapp: digitos });
                await marcarPasso("whatsapp");
                toast({ text: "WhatsApp conferido" });
                aoConcluir();
              } catch {
                toast({ text: "Não foi possível salvar.", tone: "error" });
              }
            })
          }
        >
          {salvando ? "Salvando…" : "Está certo"}
        </button>
      </Rodape>
    </Modal>
  );
}

function PassoProdutos({ aberto, produtos: iniciais, aoFechar, aoConcluir }: Janela & { produtos: ProdutoLinha[]; aoConcluir: () => void }) {
  const [produtos, setProdutos] = useState(iniciais);
  const [salvando, iniciar] = useTransition();
  const toast = useToast();
  const mudar = async (id: number, patch: { preco?: number | null; situacao?: Situacao }) => {
    setProdutos((l) => l.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    try {
      await mudarProduto(id, patch);
    } catch {
      toast({ text: "Não foi possível salvar.", tone: "error" });
    }
  };
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Preços e situação das peças" largura="max-w-[640px]">
      <p className={TEXTO}>Passe pela lista: o preço e a situação de cada peça. Cada mudança vai para o site na hora.</p>
      <ul className="-mx-1 mt-4 max-h-[52vh] divide-y divide-[var(--line)] overflow-y-auto px-1">
        {produtos.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <span className="flex size-10 flex-none items-center justify-center overflow-hidden rounded-[8px] bg-[var(--app)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.foto ? <img src={p.foto} alt="" className="size-full object-contain p-0.5" /> : <Icon name="photo_camera" className="size-4 text-[var(--ink-faint)]" />}
            </span>
            <span className="min-w-0 flex-1 truncate text-[14px]">{p.nome}</span>
            <span className="w-28">
              <CampoReais value={p.preco} onChange={(preco) => setProdutos((l) => l.map((x) => (x.id === p.id ? { ...x, preco } : x)))} />
            </span>
            <StatusSelect kind="situacao" label={`Situação de ${p.nome}`} value={p.situacao} onChange={(s) => mudar(p.id, { situacao: s as Situacao })} />
          </li>
        ))}
      </ul>
      <Rodape>
        <button type="button" className={BOTAO_VAZIO} onClick={aoFechar}>
          Depois
        </button>
        <button
          type="button"
          className={BOTAO_CHEIO}
          disabled={salvando}
          onClick={() =>
            iniciar(async () => {
              // Os preços digitados vão todos juntos aqui (o campo não salva sozinho).
              const mudados = produtos.filter((p) => p.preco !== iniciais.find((i) => i.id === p.id)?.preco);
              await Promise.all(mudados.map((p) => mudarProduto(p.id, { preco: p.preco })));
              await marcarPasso("produtos");
              toast({ text: mudados.length ? `${mudados.length} ${mudados.length === 1 ? "preço salvo" : "preços salvos"}` : "Peças conferidas" });
              aoConcluir();
            })
          }
        >
          {salvando ? "Salvando…" : "Tudo conferido"}
        </button>
      </Rodape>
    </Modal>
  );
}

function PassoPedido({ aberto, aoFechar }: Janela) {
  const router = useRouter();
  const [criando, iniciar] = useTransition();
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="O primeiro pedido">
      <p className={TEXTO}>
        Quando alguém chama no WhatsApp, anote o pedido no painel, mesmo sem tudo definido. Ele entra no quadro como <strong className="font-medium text-[var(--foreground)]">Novo</strong> e você
        arrasta conforme anda.
      </p>
      <ol className="mt-4 space-y-2 text-[13.5px]">
        {[
          ["Novo e Orçado", "a conversa e o orçamento enviado"],
          ["Confirmado", "o cliente topou; o sinal e o restante entram nas Finanças"],
          ["Na bancada e Pronto", "o trabalho; o prazo avisa quando aperta"],
          ["Entregue", "sai do quadro e fica no histórico do cliente"],
        ].map(([etapa, texto]) => (
          <li key={etapa} className="flex gap-2">
            <span className="mt-1.5 size-1.5 flex-none rounded-full bg-[var(--accent)]" />
            <span>
              <strong className="font-medium">{etapa}:</strong> <span className="text-[var(--ink-soft)]">{texto}</span>
            </span>
          </li>
        ))}
      </ol>
      <Rodape>
        <button
          type="button"
          className={BOTAO_VAZIO}
          disabled={criando}
          onClick={() =>
            iniciar(async () => {
              await criarPedidoDeExemplo();
              aoFechar();
              router.push("/painel/pedidos");
            })
          }
        >
          {criando ? "Criando…" : "Criar um exemplo para treinar"}
        </button>
        <button type="button" className={BOTAO_CHEIO} onClick={() => router.push("/painel/pedidos/novo")}>
          Anotar um pedido de verdade
        </button>
      </Rodape>
    </Modal>
  );
}

function PassoFinancas({ aberto, feito, aoFechar }: Janela & { feito: boolean }) {
  const router = useRouter();
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Começar as Finanças">
      <p className={TEXTO}>
        As Finanças juntam o dinheiro do ateliê e o da casa: o que entra dos pedidos, as contas, o cartão, a reserva. Para começar, o painel precisa saber quanto tem na conta hoje.
      </p>
      <p className={`${TEXTO} mt-3`}>
        O jeito mais rápido é mandar o extrato dos últimos 90 dias: o painel encontra o que se repete todo mês e você só confere. Sem extrato, dá para começar só com o saldo. O arquivo é lido no seu
        aparelho e não vai para ninguém.
      </p>
      <Rodape>
        <button type="button" className={BOTAO_VAZIO} onClick={aoFechar}>
          Depois
        </button>
        <button type="button" className={BOTAO_CHEIO} onClick={() => router.push(feito ? "/painel/dinheiro" : "/painel/dinheiro/comecar")}>
          {feito ? "Abrir as Finanças" : "Começar"}
        </button>
      </Rodape>
    </Modal>
  );
}

function PassoFixas({ aberto, temFinancas, aoFechar, aoConcluir, aoIrParaFinancas }: Janela & { temFinancas: boolean; aoConcluir: () => void; aoIrParaFinancas: () => void }) {
  const [valores, setValores] = useState<(number | null)[]>(FIXAS_SUGERIDAS.map(() => null));
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();
  const toast = useToast();
  const total = valores.reduce<number>((s, v) => s + (v ?? 0), 0);
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="As contas de todo mês" largura="max-w-[520px]">
      {!temFinancas ? (
        <>
          <p className={TEXTO}>Este passo lança as contas nas Finanças, então elas precisam estar começadas. Leva três minutos.</p>
          <Rodape>
            <button type="button" className={BOTAO_VAZIO} onClick={aoFechar}>
              Depois
            </button>
            <button type="button" className={BOTAO_CHEIO} onClick={aoIrParaFinancas}>
              Começar as Finanças
            </button>
          </Rodape>
        </>
      ) : (
        <>
          <p className={TEXTO}>
            Preencha só as que você tem, com o valor de um mês comum. Elas entram em todos os meses daqui para a frente, e o painel já desconta do que sobra. Dá para mudar depois em Contas fixas.
          </p>
          <ul className="mt-4 space-y-2">
            {FIXAS_SUGERIDAS.map((f, n) => (
              <li key={f.descricao} className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px]">{f.descricao}</span>
                  <span className="block text-[12px] text-[var(--ink-faint)]">{f.categoria}</span>
                </span>
                <span className="w-32">
                  <CampoReais value={valores[n]} onChange={(v) => setValores((l) => l.map((x, i) => (i === n ? v : x)))} />
                </span>
              </li>
            ))}
          </ul>
          {total ? <p className="mt-3 text-right text-[13px] text-[var(--ink-soft)]">Total por mês: {reais(total)}</p> : null}
          {erro ? <p className="mt-2 text-[13px] text-[var(--late)]">{erro}</p> : null}
          <Rodape>
            <button type="button" className={BOTAO_VAZIO} onClick={aoFechar}>
              Depois
            </button>
            <button
              type="button"
              className={BOTAO_CHEIO}
              disabled={salvando || !total}
              onClick={() =>
                iniciar(async () => {
                  const r = await salvarFixas(FIXAS_SUGERIDAS.map((f, n) => ({ descricao: f.descricao, categoria: f.categoria, valor: valores[n] ?? 0 })));
                  if (!r.ok) return setErro(r.erro ?? "Não foi possível lançar.");
                  toast({ text: `${r.criadas} ${r.criadas === 1 ? "conta lançada" : "contas lançadas"}` });
                  aoConcluir();
                })
              }
            >
              {salvando ? "Lançando…" : "Lançar as contas"}
            </button>
          </Rodape>
        </>
      )}
    </Modal>
  );
}

function PassoMeta({ aberto, inicial, aoFechar, aoConcluir }: Janela & { inicial: number | null; aoConcluir: () => void }) {
  const [valor, setValor] = useState<number | null>(inicial);
  const [salvando, iniciar] = useTransition();
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Quanto a casa precisa por mês">
      <p className={TEXTO}>
        Pense num mês comum da casa: mercado, contas, escola, transporte, um lazer. Esse é o salário que o ateliê precisa pagar para você, todo mês. Quem trabalha por conta chama de pró-labore.
      </p>
      <p className={`${TEXTO} mt-3`}>
        Com a meta, o Início das Finanças mostra se o ateliê está dando conta. Se não estiver, ou o preço das peças está baixo, ou algum gasto está alto. As duas coisas têm jeito.
      </p>
      <label className="mt-4 block text-[12.5px] font-medium">
        Por mês
        <span className="mt-1 block w-40">
          <CampoReais value={valor} onChange={setValor} />
        </span>
      </label>
      <Rodape>
        <button type="button" className={BOTAO_VAZIO} onClick={aoFechar}>
          Depois
        </button>
        <button
          type="button"
          className={BOTAO_CHEIO}
          disabled={salvando || !valor}
          onClick={() =>
            iniciar(async () => {
              await salvarMetaCasa(valor ?? 0);
              aoConcluir();
            })
          }
        >
          Salvar a meta
        </button>
      </Rodape>
    </Modal>
  );
}

function PassoLicao({ aberto, aoFechar, aoConcluir }: Janela & { aoConcluir: () => void }) {
  const router = useRouter();
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Primeira lição: dois bolsos, uma conta">
      <p className={TEXTO}>
        O dinheiro do ateliê e o da casa caem na mesma conta, e tudo bem. O que não pode é misturar o olhar: a madeira comprada no mês não é gasto da casa, e o mercado não é custo da peça.
      </p>
      <p className={`${TEXTO} mt-3`}>
        Separando, você descobre três coisas: se o ateliê se paga, quanto ele pode pagar para a casa e se o preço das peças está certo. A lição completa leva três minutos.
      </p>
      <Rodape>
        <button
          type="button"
          className={BOTAO_VAZIO}
          onClick={async () => {
            await marcarPasso("licao");
            aoConcluir();
          }}
        >
          Marcar como lida
        </button>
        <button type="button" className={BOTAO_CHEIO} onClick={() => router.push("/painel/dinheiro/aprender/separar")}>
          Ler a lição
        </button>
      </Rodape>
    </Modal>
  );
}
