"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon, { type IconName } from "@/painel/ui/Icon";
import PageHeader from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { Campo, Cartao, INPUT } from "@/painel/ui/campos";
import { BOTAO_CHEIO, BOTAO_VAZIO, Confirmar } from "@/painel/ui/Modal";
import { TROCAR_TEMA } from "@/painel/ui/ambientes";
import { mudarNome, mudarSenha } from "@/painel/conta-acoes";
import { DICAS, type Guia } from "@/painel/guia/conteudo";
import { LICOES } from "@/painel/guia/licoes";
import { abrirGuia } from "@/painel/guia/eventos";
import { mostrarPassos } from "@/painel/guia/acoes";

const CONFIGURACOES: { titulo: string; texto: string; href: string; icone: IconName }[] = [
  { titulo: "Dados da loja", texto: "WhatsApp, contato, desconto do kit e as mensagens prontas.", href: "/painel/loja/configuracoes", icone: "tune" },
  { titulo: "Imagens do site", texto: "As fotos do topo, da faixa, da órbita e da galeria.", href: "/painel/loja/imagens", icone: "photo_camera" },
  { titulo: "Categorias e madeiras", texto: "Como as peças se agrupam no site.", href: "/painel/loja/categorias", icone: "sell" },
  { titulo: "Finanças: conta e dados", texto: "A conta corrente, o backup e recomeçar pelo extrato.", href: "/painel/dinheiro/dados", icone: "payments" },
];

/**
 * Sua conta (12/12/2026): o nome, a senha, o tema, os atalhos para as configurações gerais e os tutoriais
 * para rever (boas-vindas, a dica de cada tela, os primeiros passos e as lições).
 */
export default function ContaTela({ nome, email, estudio, guia }: { nome: string; email: string; estudio: boolean; guia: Guia }) {
  const toast = useToast();
  const router = useRouter();
  const [meuNome, setMeuNome] = useState(nome);
  const [salvandoNome, setSalvandoNome] = useState(false);
  const [senha, setSenha] = useState({ atual: "", nova: "", repetir: "" });
  const [erroSenha, setErroSenha] = useState<string>();
  const [salvandoSenha, setSalvandoSenha] = useState(false);
  const [tema, setTema] = useState<"light" | "dark">("light");
  const [recomecar, setRecomecar] = useState(false);

  useEffect(() => setTema(document.documentElement.dataset.theme === "dark" ? "dark" : "light"), []);

  const salvarNome = async () => {
    setSalvandoNome(true);
    const r = await mudarNome(meuNome).catch(() => ({ ok: false, erro: "Não foi possível salvar." }));
    setSalvandoNome(false);
    if (!r.ok) return toast({ text: r.erro ?? "Não foi possível salvar.", tone: "error" });
    toast({ text: "Nome salvo" });
    router.refresh();
  };

  const salvarSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroSenha(undefined);
    if (senha.nova !== senha.repetir) return setErroSenha("A senha nova e a repetição não são iguais.");
    setSalvandoSenha(true);
    const r = await mudarSenha(senha.atual, senha.nova).catch(() => ({ ok: false, erro: "Não foi possível trocar a senha." }));
    setSalvandoSenha(false);
    if (!r.ok) return setErroSenha(r.erro);
    setSenha({ atual: "", nova: "", repetir: "" });
    toast({ text: "Senha trocada. Use a nova no próximo login." });
  };

  const trocarTema = (t: "light" | "dark") => {
    setTema(t);
    window.dispatchEvent(new CustomEvent(TROCAR_TEMA, { detail: t }));
  };

  const lidas = LICOES.filter((l) => guia.licoes?.[l.id]).length;
  const passosEscondidos = Boolean(guia.passosDispensados);

  return (
    <main className="mx-auto w-full max-w-[1000px] px-5 pb-20 sm:px-8">
      <PageHeader title="Sua conta" subtitle="Seus dados, a senha, a aparência do painel e os tutoriais para rever quando quiser." tabs={false} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Cartao titulo="Seus dados">
          <div className="flex flex-col gap-4">
            <Campo label="Nome" dica="Como o painel chama você.">
              <input className={INPUT} value={meuNome} onChange={(e) => setMeuNome(e.target.value)} maxLength={80} autoComplete="name" />
            </Campo>
            <Campo label="E-mail" dica={estudio ? "Troque pelo /admin." : "É o seu login. Para trocar, fale com o estúdio."}>
              <input className={`${INPUT} text-[var(--ink-soft)]`} value={email} readOnly />
            </Campo>
            <div>
              <button type="button" className={BOTAO_CHEIO} disabled={salvandoNome || meuNome.trim() === nome || !meuNome.trim()} onClick={salvarNome}>
                {salvandoNome ? "Salvando…" : "Salvar o nome"}
              </button>
            </div>
          </div>
        </Cartao>

        <Cartao titulo="Senha">
          <form className="flex flex-col gap-4" onSubmit={salvarSenha}>
            <input type="email" value={email} autoComplete="username" readOnly hidden />
            <Campo label="Senha atual">
              <input className={INPUT} type="password" autoComplete="current-password" value={senha.atual} onChange={(e) => setSenha((s) => ({ ...s, atual: e.target.value }))} required />
            </Campo>
            <Campo label="Senha nova" dica="Pelo menos 8 caracteres.">
              <input className={INPUT} type="password" autoComplete="new-password" minLength={8} value={senha.nova} onChange={(e) => setSenha((s) => ({ ...s, nova: e.target.value }))} required />
            </Campo>
            <Campo label="Repita a senha nova">
              <input className={INPUT} type="password" autoComplete="new-password" minLength={8} value={senha.repetir} onChange={(e) => setSenha((s) => ({ ...s, repetir: e.target.value }))} required />
            </Campo>
            {erroSenha ? (
              <p className="text-[13px] text-[var(--late)]" role="alert">
                {erroSenha}
              </p>
            ) : null}
            <div>
              <button type="submit" className={BOTAO_CHEIO} disabled={salvandoSenha}>
                {salvandoSenha ? "Trocando…" : "Trocar a senha"}
              </button>
            </div>
          </form>
        </Cartao>
      </div>

      <div className="mt-6">
        <Cartao titulo="Aparência">
          <div className="flex flex-wrap gap-3">
            {(
              [
                ["light", "Claro", "light_mode"],
                ["dark", "Escuro", "dark_mode"],
              ] as const
            ).map(([valor, rotulo, icone]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={tema === valor}
                onClick={() => trocarTema(valor)}
                className={`flex min-w-36 items-center gap-2.5 rounded-[12px] border px-4 py-3 text-[14px] transition-colors ${
                  tema === valor ? "border-[var(--foreground)] bg-[var(--pill)] font-medium" : "border-[var(--line)] hover:bg-[var(--pill)]"
                }`}
              >
                <Icon name={icone} className="size-5" /> {rotulo}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[12.5px] text-[var(--ink-faint)]">Fica guardado neste aparelho. O atalho também está no rodapé do menu.</p>
        </Cartao>
      </div>

      <section className="mt-6" data-tour="conta-configuracoes">
        <h2 className="mb-3 text-[15px] font-semibold">Configurações gerais</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {CONFIGURACOES.map((c) => (
            <Link key={c.href} href={c.href} className="card flex items-start gap-3 p-4 transition-colors hover:bg-[var(--pill)]">
              <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-[var(--hover)]">
                <Icon name={c.icone} className="size-[18px]" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[14px] font-medium">{c.titulo}</span>
                <span className="text-[13px] leading-snug text-[var(--ink-soft)]">{c.texto}</span>
              </span>
            </Link>
          ))}
          {estudio ? (
            <a href="/admin" className="card flex items-start gap-3 p-4 transition-colors hover:bg-[var(--pill)]">
              <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-[var(--hover)]">
                <Icon name="tune" className="size-[18px]" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[14px] font-medium">Admin do estúdio</span>
                <span className="text-[13px] leading-snug text-[var(--ink-soft)]">Usuários, arquivo e o resto do CMS. Só aparece para o estúdio.</span>
              </span>
            </a>
          ) : null}
        </div>
      </section>

      <section className="mt-8" data-tour="conta-tutoriais">
        <h2 className="mb-1 text-[15px] font-semibold">Tutoriais</h2>
        <p className="mb-3 text-[13.5px] text-[var(--ink-soft)]">Tudo o que o painel ensinou na primeira vez, para ver de novo.</p>
        <div className="card divide-y divide-[var(--line)]">
          <Linha icone="logo" titulo="Boas-vindas" texto="A apresentação do painel, em seis telas." acao={<button type="button" className={BOTAO_VAZIO} onClick={() => abrirGuia({ tipo: "boas-vindas" })}>Ver de novo</button>} />
          <Linha
            icone="checklist"
            titulo="Primeiros passos"
            texto={passosEscondidos ? "A lista está escondida no Hoje." : "A lista de configurações iniciais, no Hoje."}
            acao={
              passosEscondidos ? (
                <button
                  type="button"
                  className={BOTAO_VAZIO}
                  onClick={async () => {
                    await mostrarPassos().catch(() => undefined);
                    router.push("/painel#primeiros-passos");
                  }}
                >
                  Mostrar a lista
                </button>
              ) : (
                <Link href="/painel#primeiros-passos" className={BOTAO_VAZIO}>
                  Abrir
                </Link>
              )
            }
          />
          <Linha
            icone="description"
            titulo="Lições de finanças"
            texto={`${lidas} de ${LICOES.length} lidas.`}
            acao={
              <Link href="/painel/dinheiro/aprender" className={BOTAO_VAZIO}>
                Abrir
              </Link>
            }
          />
          <div className="p-4">
            <p className="text-[14px] font-medium">A dica de cada tela</p>
            <p className="mb-3 text-[13px] text-[var(--ink-soft)]">O passeio guiado que aparece na primeira visita. Escolha a tela:</p>
            <div className="flex flex-wrap gap-2">
              {DICAS.map((d) => (
                <Link
                  key={d.dica.chave}
                  href={`${d.endereco}?guia=dica`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1 text-[13px] hover:bg-[var(--pill)]"
                >
                  {guia.dicas?.[d.dica.chave] ? <Icon name="check" className="size-3.5 text-[var(--ink-faint)]" /> : null}
                  {d.nome}
                </Link>
              ))}
            </div>
          </div>
          <Linha
            icone="history"
            titulo="Recomeçar o guia"
            texto="Mostra as boas-vindas e todas as dicas de novo, como na primeira vez. A meta e as lições lidas ficam."
            acao={
              <button type="button" className={BOTAO_VAZIO} onClick={() => setRecomecar(true)}>
                Recomeçar
              </button>
            }
          />
        </div>
      </section>

      <Confirmar
        aberto={recomecar}
        titulo="Recomeçar o guia?"
        texto="As boas-vindas abrem de novo e cada tela volta a mostrar a dica na primeira visita."
        confirmar="Recomeçar"
        perigo={false}
        aoConfirmar={() => {
          setRecomecar(false);
          abrirGuia({ tipo: "recomecar" });
        }}
        aoCancelar={() => setRecomecar(false)}
      />
    </main>
  );
}

function Linha({ icone, titulo, texto, acao }: { icone: IconName | "logo"; titulo: string; texto: string; acao: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 p-4">
      <span className="flex size-9 flex-none items-center justify-center rounded-[10px] bg-[var(--hover)]">
        <Icon name={icone === "logo" ? "light_mode" : icone} className="size-[18px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[14px] font-medium">{titulo}</span>
        <span className="text-[13px] leading-snug text-[var(--ink-soft)]">{texto}</span>
      </span>
      <span className="flex-none">{acao}</span>
    </div>
  );
}
