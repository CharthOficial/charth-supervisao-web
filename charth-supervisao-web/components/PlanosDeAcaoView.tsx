"use client";

import { useMemo, useState } from "react";
import FiltroChips from "./FiltroChips";
import PlanoCard from "./PlanoCard";
import {
  ACTION_PLAN_PRIORITY_COLOR,
  ACTION_PLAN_PRIORITY_OPTIONS,
  ACTION_PLAN_STATUS_COLOR,
  ACTION_PLAN_STATUS_OPTIONS,
} from "../lib/formConfig";
import {
  FILTROS_PADRAO,
  ROTULOS_ORDEM,
  estaEncerrado,
  estaVencido,
  filtrar,
  ordenar,
  planosParaCsv,
  type AtualizacaoPlano,
  type Filtros,
  type Ordem,
} from "../lib/planosUtils";
import type { PlanoAcao } from "../lib/types";

const PASSO = 20;

/** Ids na ordem em que a lista deve aparecer para estes filtros. */
function idsOrdenados(lista: PlanoAcao[], f: Filtros): string[] {
  return ordenar(filtrar(lista, f), f.ordem).map((p) => p.id);
}

function alternar(lista: string[], valor: string): string[] {
  return lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];
}

function Kpi({ titulo, valor, destaque }: { titulo: string; valor: number; destaque?: boolean }) {
  return (
    <div className="kpi">
      <div className="kpi-titulo">{titulo}</div>
      <div className="kpi-valor" style={destaque && valor > 0 ? { color: "var(--charth-critical)" } : undefined}>
        {valor}
      </div>
    </div>
  );
}

export default function PlanosDeAcaoView({
  planos,
  podeEditar,
  onSalvar,
}: {
  planos: PlanoAcao[];
  podeEditar: boolean;
  onSalvar: (id: string, dados: AtualizacaoPlano) => Promise<void>;
}) {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_PADRAO);
  const [limite, setLimite] = useState(PASSO);
  const [abertoId, setAbertoId] = useState<string | null>(null);
  // A ordem da lista só é recalculada quando os filtros mudam ou um cartão é fechado.
  // Assim, um plano que acabou de ser salvo não some nem pula de lugar enquanto a pessoa
  // ainda está olhando para ele (ex.: prazo adiado, ou status "Concluído" com o filtro de abertos).
  const [ordemIds, setOrdemIds] = useState<string[]>(() => idsOrdenados(planos, FILTROS_PADRAO));

  function mudar(parcial: Partial<Filtros>) {
    const novos = { ...filtros, ...parcial };
    setFiltros(novos);
    setOrdemIds(idsOrdenados(planos, novos));
    setLimite(PASSO);
    setAbertoId(null);
  }

  function alternarCartao(id: string) {
    if (abertoId === id) {
      setAbertoId(null);
      setOrdemIds(idsOrdenados(planos, filtros)); // arruma a lista com os dados já salvos
    } else {
      setAbertoId(id);
    }
  }

  const lojas = useMemo(
    () => Array.from(new Set(planos.map((p) => p.lojaId))).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [planos]
  );
  const porId = useMemo(() => new Map(planos.map((p) => [p.id, p])), [planos]);
  const filtrados = useMemo(
    () => ordemIds.map((id) => porId.get(id)).filter((p): p is PlanoAcao => Boolean(p)),
    [ordemIds, porId]
  );
  const visiveis = filtrados.slice(0, limite);

  // Quantos planos cada botão traria, considerando os outros filtros.
  const contar = (dim: "loja" | "status" | "prioridade", teste: (p: PlanoAcao) => boolean) =>
    filtrar(planos, filtros, dim).filter(teste).length;

  const alterouFiltros = JSON.stringify(filtros) !== JSON.stringify(FILTROS_PADRAO);

  function exportarCsv() {
    const lista = ordenar(filtrar(planos, filtros), filtros.ordem); // sempre o resultado atual dos filtros
    const blob = new Blob([planosParaCsv(lista)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `planos_de_acao_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="pagina-planos">
      <div className="kpi-grid">
        <Kpi titulo="Planos no filtro" valor={filtrados.length} />
        <Kpi titulo="Em aberto" valor={filtrados.filter((p) => !estaEncerrado(p)).length} />
        <Kpi titulo="Prioridade alta" valor={filtrados.filter((p) => p.prioridade === "Alta").length} />
        <Kpi titulo="Vencidos" valor={filtrados.filter(estaVencido).length} destaque />
      </div>

      <section className="filtros" aria-label="Filtros">
        <div className="filtros-linha">
          <input
            className="busca"
            type="search"
            placeholder="Buscar plano, loja ou responsável"
            value={filtros.busca}
            onChange={(e) => mudar({ busca: e.target.value })}
            aria-label="Buscar planos"
          />
          <select
            className="ordenar"
            value={filtros.ordem}
            onChange={(e) => mudar({ ordem: e.target.value as Ordem })}
            aria-label="Ordenar por"
          >
            {(Object.keys(ROTULOS_ORDEM) as Ordem[]).map((o) => (
              <option key={o} value={o}>
                Ordenar: {ROTULOS_ORDEM[o]}
              </option>
            ))}
          </select>
          {alterouFiltros && (
            <button type="button" className="botao-link" onClick={() => mudar({ ...FILTROS_PADRAO })}>
              Limpar filtros
            </button>
          )}
        </div>

        <FiltroChips
          rotulo="Loja"
          opcoes={lojas.map((l) => ({ valor: l, contagem: contar("loja", (p) => p.lojaId === l) }))}
          selecionados={filtros.lojas}
          onAlternar={(v) => mudar({ lojas: alternar(filtros.lojas, v) })}
        />
        <FiltroChips
          rotulo="Status"
          opcoes={ACTION_PLAN_STATUS_OPTIONS.map((s) => ({
            valor: s,
            cor: ACTION_PLAN_STATUS_COLOR[s],
            contagem: contar("status", (p) => p.status === s),
          }))}
          selecionados={filtros.status}
          onAlternar={(v) => mudar({ status: alternar(filtros.status, v) })}
        />
        <FiltroChips
          rotulo="Prioridade"
          opcoes={ACTION_PLAN_PRIORITY_OPTIONS.map((s) => ({
            valor: s,
            cor: ACTION_PLAN_PRIORITY_COLOR[s],
            contagem: contar("prioridade", (p) => p.prioridade === s),
          }))}
          selecionados={filtros.prioridades}
          onAlternar={(v) => mudar({ prioridades: alternar(filtros.prioridades, v) })}
        />
        <FiltroChips
          rotulo="Prazo"
          opcoes={[
            {
              valor: "vencidos",
              rotulo: "Somente vencidos",
              contagem: filtrar(planos, { ...filtros, soVencidos: false }).filter(estaVencido).length,
            },
          ]}
          selecionados={filtros.soVencidos ? ["vencidos"] : []}
          onAlternar={() => mudar({ soVencidos: !filtros.soVencidos })}
        />
      </section>

      <div className="resultado-barra">
        <span>
          Mostrando <strong>{visiveis.length}</strong> de <strong>{filtrados.length}</strong>{" "}
          {filtrados.length === 1 ? "plano" : "planos"}
        </span>
        <button type="button" className="botao-secundario" onClick={exportarCsv} disabled={filtrados.length === 0}>
          Exportar CSV
        </button>
      </div>

      {filtrados.length === 0 ? (
        <div className="vazio">
          <p>Nenhum plano encontrado com esses filtros.</p>
          {alterouFiltros && (
            <button type="button" className="botao-secundario" onClick={() => mudar({ ...FILTROS_PADRAO })}>
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <>
          {visiveis.map((p) => (
            <PlanoCard
              key={p.id}
              plano={p}
              podeEditar={podeEditar}
              aberto={abertoId === p.id}
              onAlternar={() => alternarCartao(p.id)}
              onSalvar={onSalvar}
            />
          ))}
          {visiveis.length < filtrados.length && (
            <div className="mais">
              <button type="button" className="botao-secundario" onClick={() => setLimite((l) => l + PASSO)}>
                Mostrar mais {Math.min(PASSO, filtrados.length - visiveis.length)}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
