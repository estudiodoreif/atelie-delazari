"use client";

import { useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { Botao, Campo } from "@/painel/ui/dinheiro/ui";
import { criarCartao } from "@/painel/dinheiro/dados/acoes";

export function NovoCartao() {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const avisar = useAvisar();

  return (
    <form
      className="mt-4 flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!nome.trim()) return setErro("Dê um nome ao cartão.");
        iniciar(async () => {
          const r = await criarCartao({ nome });
          if (!r.ok) return setErro(r.campos?.nome ?? r.erro);
          setNome("");
          setErro(undefined);
          avisar({ texto: `Cartão ${r.dados.nome} adicionado.` });
        });
      }}
      noValidate
    >
      <Campo id="novo-cartao" rotulo="Novo cartão" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: C6" erro={erro} className="flex-1" />
      <Botao type="submit" variante="secundario" carregando={salvando}>
        Adicionar
      </Botao>
    </form>
  );
}

