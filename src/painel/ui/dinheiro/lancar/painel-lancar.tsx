"use client";

import { AMBIENTE_ACTION } from "@/painel/ui/ambientes";
import { replaceParams } from "@/painel/ui/useOpenParam";

import { Trash2, X } from "@/painel/ui/dinheiro/simbolos";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { mesLongo } from "@/painel/dinheiro/lib/formato";
import { Botao, BotaoAcao, Segmentado } from "@/painel/ui/dinheiro/ui";
import { desfazerExclusao, excluirItem } from "@/painel/dinheiro/dados/acoes";
import { ContextoPainel, type Ambiente, type PedidoPainel, type TipoPainel } from "./contexto";
import { DuplicarLancamento } from "./duplicar";
import { FormDespesa } from "./form-despesa";
import { FormOcorrencia } from "./form-ocorrencia";
import { FormParcela } from "./form-parcela";
import { FormProvisao } from "./form-provisao";
import { FormReceita } from "./form-receita";
import { FormRecorrente } from "./form-recorrente";
import { PreencherPorFrase } from "./preencher-por-frase";

/**
 * Painel Lançar (P01) e Editar (P02). Abre de qualquer tela: pelo botão fixo ou pela tecla N.
 * No computador abre de lado; no celular, de baixo para cima.
 */
export function ProvedorPainelLancar({ ambiente, children }: { ambiente: Ambiente; children: ReactNode }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pedido, setPedido] = useState<PedidoPainel>({});
  const [tipo, setTipo] = useState<TipoPainel>("despesa");
  const [chave, setChave] = useState(0);
  const [alterado, setAlterado] = useState(false);
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [aberto, setAberto] = useState(false);
  /** Conta as aberturas: o campo "Preencher por frase" recomeça vazio a cada vez que o painel abre. */
  const [abertura, setAbertura] = useState(0);
  const avisar = useAvisar();

  // Com o painel aberto, a página de trás não rola (no celular ela subia junto com o painel).
  useEffect(() => {
    if (!aberto) return;
    const raiz = document.documentElement;
    const antes = raiz.style.overflow;
    raiz.style.overflow = "hidden";
    return () => {
      raiz.style.overflow = antes;
    };
  }, [aberto]);

  const abrir = useCallback((novo: PedidoPainel = {}) => {
    setPedido(novo);
    setTipo(
      novo.molde || novo.edicao?.origem === "recorrente" || novo.edicao?.origem === "parcela"
        ? "recorrente"
        : novo.edicao
          ? novo.edicao.origem === "lancamento"
            ? "despesa"
            : "receita"
          : (novo.tipo ?? "despesa"),
    );
    setChave((c) => c + 1);
    setAbertura((a) => a + 1);
    setAlterado(false);
    setConfirmarDescarte(false);
    dialogo.current?.showModal();
    setAberto(true);
  }, []);

  /** A frase do topo preenche o formulário: troca o pedido sem fechar o painel, e conta como algo digitado (P14). */
  const preencher = useCallback((novo: PedidoPainel) => {
    setPedido(novo);
    setTipo(novo.tipo ?? "despesa");
    setChave((c) => c + 1);
    setAlterado(true);
  }, []);

  const fecharDeVez = useCallback(() => {
    setConfirmarDescarte(false);
    setAlterado(false);
    dialogo.current?.close();
  }, []);

  // P14: fechar com dados digitados pede confirmação.
  const pedirFechar = useCallback(() => {
    if (alterado) setConfirmarDescarte(true);
    else fecharDeVez();
  }, [alterado, fecharDeVez]);

  // Dinheiro in the studio (23/11/2026): the studio's main button and its N key ask the ambiente for its action
  // (AMBIENTE_ACTION). On Início it goes to the phrase field there; elsewhere it opens Lançar. Coming from
  // another ambiente, the address brings ?lancar=1.
  useEffect(() => {
    const lancar = () => {
      const campo = document.getElementById("inicio-frase");
      if (campo) campo.focus();
      else abrir();
    };
    function acao(e: Event) {
      if ((e as CustomEvent<string>).detail !== "dinheiro") return;
      e.preventDefault();
      lancar();
    }
    window.addEventListener(AMBIENTE_ACTION, acao);
    if (new URLSearchParams(window.location.search).get("lancar") === "1") {
      replaceParams({ lancar: null });
      lancar();
    }
    return () => window.removeEventListener(AMBIENTE_ACTION, acao);
  }, [abrir]);

  async function excluir() {
    const edicao = pedido.edicao;
    if (!edicao || edicao.origem === "recorrente" || edicao.origem === "parcela") return;
    setExcluindo(true);
    const r = await excluirItem({ origem: edicao.origem, id: edicao.id });
    setExcluindo(false);
    if (!r.ok) {
      avisar({ texto: r.erro, tipo: "erro" });
      return;
    }
    fecharDeVez();
    avisar({
      texto: edicao.origem === "lancamento" ? "Lançamento excluído." : "Receita excluída.",
      acao: {
        rotulo: "Desfazer",
        executar: async () => {
          const d = await desfazerExclusao(r.dados);
          if (!d.ok) avisar({ texto: d.erro, tipo: "erro" });
        },
      },
    });
  }

  const editando = Boolean(pedido.edicao || pedido.molde || pedido.provisao);
  const ocorrencia = pedido.edicao?.origem === "recorrente" ? pedido.edicao : undefined;
  const parcela = pedido.edicao?.origem === "parcela" ? pedido.edicao : undefined;
  const titulo = pedido.provisao
    ? `Reserva: ${pedido.provisao.nome}`
    : parcela
    ? "Compra parcelada"
    : ocorrencia
    ? "Editar este mês"
    : pedido.molde
      ? "Editar conta fixa"
      : editando
        ? tipo === "despesa"
          ? "Editar despesa"
          : "Editar receita"
        : "Lançar";
  const aoSalvarSimples = (texto: string) => {
    fecharDeVez();
    avisar({ texto });
  };

  return (
    <ContextoPainel.Provider value={{ abrir, ambiente }}>
      {children}
      <dialog
        ref={dialogo}
        aria-labelledby="painel-titulo"
        onCancel={(e) => {
          e.preventDefault();
          pedirFechar();
        }}
        onClick={(e) => {
          if (e.target === dialogo.current) pedirFechar();
        }}
        onClose={() => setAberto(false)}
        // Celular: gaveta presa ao rodapé, na largura toda, por cima do menu. Computador: de lado, na altura toda.
        className="gaveta vidro m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-b-none p-0 pb-[env(safe-area-inset-bottom)] text-tinta shadow-folha md:my-3 md:mr-3 md:ml-auto md:h-[calc(100dvh-1.5rem)] md:max-h-[calc(100dvh-1.5rem)] md:w-[28rem] md:rounded-vidro md:pb-0"
      >
        <span aria-hidden className="mx-auto mt-2.5 block h-1.5 w-11 rounded-full bg-linha md:hidden" />
        <div className="flex items-center justify-between px-5 pt-3 pb-1 md:pt-4">
          <h2 id="painel-titulo" className="titulo text-[1.375rem]">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={pedirFechar}
            aria-label="Fechar"
            className="grid size-10 place-items-center rounded-full bg-nevoa hover:bg-verde-claro"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <div className="px-5 pt-4 pb-6">
          {confirmarDescarte ? (
            <div role="alertdialog" aria-labelledby="descartar-titulo" className="mb-5 rounded-[1.25rem] bg-verde-claro p-4">
              <p id="descartar-titulo" className="font-medium">
                Descartar o que foi digitado?
              </p>
              <div className="mt-3 flex gap-2">
                <Botao variante="principal" onClick={fecharDeVez}>
                  Descartar
                </Botao>
                <Botao variante="secundario" onClick={() => setConfirmarDescarte(false)} autoFocus>
                  Continuar editando
                </Botao>
              </div>
            </div>
          ) : null}

          {/* O formulário fica sempre à vista; a frase é um atalho que o preenche. */}
          {editando ? null : <PreencherPorFrase key={`a${abertura}`} ambiente={ambiente} aoPreencher={preencher} />}

          {editando ? null : (
            <div className="mb-5">
              <Segmentado
                nome="tipo-lancamento"
                legenda="O que você quer lançar?"
                esconderLegenda
                valor={tipo}
                aoMudar={(v) => {
                  setTipo(v);
                  setAlterado(false);
                }}
                opcoes={[
                  { valor: "despesa", rotulo: "Despesa" },
                  { valor: "receita", rotulo: "Receita" },
                  { valor: "recorrente", rotulo: "Conta fixa" },
                ]}
              />
            </div>
          )}

          {pedido.provisao ? (
            <FormProvisao key={`v${chave}`} provisao={pedido.provisao} aoAlterar={() => setAlterado(true)} aoSalvar={aoSalvarSimples} />
          ) : parcela ? (
            <FormParcela key={`p${chave}`} parcela={parcela} ambiente={ambiente} aoSalvar={aoSalvarSimples} />
          ) : ocorrencia ? (
            <FormOcorrencia key={`o${chave}`} ocorrencia={ocorrencia} aoAlterar={() => setAlterado(true)} aoSalvar={aoSalvarSimples} />
          ) : tipo === "recorrente" ? (
            <FormRecorrente
              key={`c${chave}`}
              ambiente={ambiente}
              pedido={pedido}
              aoAlterar={() => setAlterado(true)}
              aoSalvar={(texto) => {
                fecharDeVez();
                avisar({ texto, acao: editando ? undefined : { rotulo: "Cadastrar outra", executar: () => abrir({ tipo: "recorrente" }) } });
              }}
            />
          ) : tipo === "despesa" ? (
            <FormDespesa
              key={`d${chave}`}
              ambiente={ambiente}
              pedido={pedido}
              aoAlterar={() => setAlterado(true)}
              aoSalvar={(texto, acao) => {
                fecharDeVez();
                avisar({ texto, acao: acao ?? (editando ? undefined : { rotulo: "Lançar outra", executar: () => abrir({ tipo: "despesa" }) }) });
              }}
            />
          ) : (
            <FormReceita
              key={`r${chave}`}
              ambiente={ambiente}
              pedido={pedido}
              aoAlterar={() => setAlterado(true)}
              aoSalvar={(texto) => {
                fecharDeVez();
                avisar({ texto, acao: editando ? undefined : { rotulo: "Lançar outra", executar: () => abrir({ tipo: "receita" }) } });
              }}
            />
          )}

          {pedido.edicao && pedido.edicao.origem !== "recorrente" && pedido.edicao.origem !== "parcela" ? (
            <div className="mt-8 flex flex-wrap gap-2 border-t border-linha pt-5">
              {pedido.edicao.origem === "lancamento" ? (
                <DuplicarLancamento
                  // Volta fechado a cada lançamento aberto.
                  key={pedido.edicao.id}
                  id={pedido.edicao.id}
                  mes={pedido.edicao.mes}
                  noCartao={pedido.edicao.forma !== "debito" && pedido.edicao.forma !== "fixa"}
                  alterado={alterado}
                  ambiente={ambiente}
                  aoDuplicar={(novoId, para) => {
                    const descricao = pedido.edicao?.descricao || "Lançamento";
                    fecharDeVez();
                    avisar({
                      texto: `${descricao} duplicado em ${mesLongo(para)}.`,
                      acao: {
                        rotulo: "Desfazer",
                        executar: async () => {
                          const d = await excluirItem({ origem: "lancamento", id: novoId });
                          if (!d.ok) avisar({ texto: d.erro, tipo: "erro" });
                        },
                      },
                    });
                  }}
                />
              ) : null}
              <BotaoAcao perigo icone={Trash2} onClick={excluir} carregando={excluindo}>
                Excluir
              </BotaoAcao>
            </div>
          ) : null}
        </div>
      </dialog>
    </ContextoPainel.Provider>
  );
}
