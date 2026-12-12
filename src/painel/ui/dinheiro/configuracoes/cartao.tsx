"use client";

import { useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { Botao, Campo } from "@/painel/ui/dinheiro/ui";
import { atualizarCartao } from "@/painel/dinheiro/dados/acoes";

type Cartao = { id: string; nome: string; diaFechamento: number | null; diaVencimento: number | null; arquivado: boolean };

const lerDia = (texto: string) => (texto ? Number(texto) : null);

/** T44: nome, dia de fechamento e dia de vencimento de um cartão. Com o fechamento, o Lançar acerta a fatura sozinho (RM49). */
export function LinhaCartao({ cartao }: { cartao: Cartao }) {
  const avisar = useAvisar();
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(cartao.nome);
  const [fechamento, setFechamento] = useState(cartao.diaFechamento ? String(cartao.diaFechamento) : "");
  const [vencimento, setVencimento] = useState(cartao.diaVencimento ? String(cartao.diaVencimento) : "");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, iniciar] = useTransition();

  if (!editando) {
    return (
      <li className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div>
          <p className="font-medium">
            {cartao.nome}
            {cartao.arquivado ? <span className="ml-2 text-sm font-normal text-cinza">arquivado</span> : null}
          </p>
          <p className="text-sm text-grafite">
            {cartao.diaFechamento ? `Fecha dia ${cartao.diaFechamento}` : "Dia de fechamento não cadastrado"}
            {cartao.diaVencimento ? `, vence dia ${cartao.diaVencimento}` : ""}
          </p>
        </div>
        <Botao variante="secundario" className="min-h-9 px-3 text-sm" onClick={() => setEditando(true)}>
          Editar
        </Botao>
      </li>
    );
  }

  return (
    <li className="py-3">
      <form
        className="space-y-4 rounded-controle bg-nevoa p-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const f = lerDia(fechamento);
          const v = lerDia(vencimento);
          const novos: Record<string, string> = {};
          if (!nome.trim()) novos.nome = "Dê um nome ao cartão.";
          if (f !== null && !(f >= 1 && f <= 31)) novos.fechamento = "Use um dia de 1 a 31.";
          if (v !== null && !(v >= 1 && v <= 31)) novos.vencimento = "Use um dia de 1 a 31.";
          setErros(novos);
          if (Object.keys(novos).length) return;
          iniciar(async () => {
            const r = await atualizarCartao({ id: cartao.id, nome, diaFechamento: f, diaVencimento: v });
            if (!r.ok) return setErros({ ...(r.campos ?? {}), geral: r.erro });
            setEditando(false);
            avisar({ texto: `Cartão ${nome} atualizado.` });
          });
        }}
      >
        <Campo id={`cartao-nome-${cartao.id}`} rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} erro={erros.nome} />
        <div className="grid grid-cols-2 gap-3">
          <Campo
            id={`cartao-fechamento-${cartao.id}`}
            rotulo="Dia do fechamento"
            inputMode="numeric"
            value={fechamento}
            onChange={(e) => setFechamento(e.target.value.replace(/\D/g, "").slice(0, 2))}
            erro={erros.fechamento ?? erros.diaFechamento}
          />
          <Campo
            id={`cartao-vencimento-${cartao.id}`}
            rotulo="Dia do vencimento"
            inputMode="numeric"
            value={vencimento}
            onChange={(e) => setVencimento(e.target.value.replace(/\D/g, "").slice(0, 2))}
            erro={erros.vencimento ?? erros.diaVencimento}
          />
        </div>
        <p className="text-sm text-grafite">
          Compras até o dia do fechamento entram na fatura que vence a seguir. Se o vencimento vem depois do fechamento no mesmo mês (fecha 9,
          vence 16), a fatura é desse mês; se vem antes (fecha 28, vence 5), é do mês seguinte.
        </p>
        {erros.geral ? (
          <p role="alert" className="rounded-2xl bg-nevoa px-4 py-3 text-sm font-medium">
            {erros.geral}
          </p>
        ) : null}
        <div className="flex gap-2">
          <Botao type="submit" carregando={salvando}>
            Salvar
          </Botao>
          <Botao type="button" variante="secundario" onClick={() => setEditando(false)}>
            Cancelar
          </Botao>
        </div>
      </form>
    </li>
  );
}
