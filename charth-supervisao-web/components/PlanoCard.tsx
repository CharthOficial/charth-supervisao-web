"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { actionSuggestion } from "../lib/actionSuggestions";
import { formatarDataBR } from "../lib/dateUtils";
import {
  ACTION_PLAN_PRIORITY_COLOR,
  ACTION_PLAN_STATUS_COLOR,
  ACTION_PLAN_STATUS_OPTIONS,
} from "../lib/formConfig";
import { NOTA_PADRAO, diasDeAtraso, estaVencido, type AtualizacaoPlano } from "../lib/planosUtils";
import type { PlanoAcao } from "../lib/types";

interface Props {
  plano: PlanoAcao;
  podeEditar: boolean;
  aberto: boolean;
  onAlternar: () => void;
  onSalvar: (id: string, dados: AtualizacaoPlano) => Promise<void>;
}

export default function PlanoCard({ plano, podeEditar, aberto, onAlternar, onSalvar }: Props) {
  const notaInicial = (plano.observacoes ?? "").trim() === NOTA_PADRAO ? "" : (plano.observacoes ?? "");

  const [status, setStatus] = useState<PlanoAcao["status"]>(plano.status);
  const [responsavel, setResponsavel] = useState(plano.responsavel ?? "");
  const [prazo, setPrazo] = useState(plano.prazo);
  const [obs, setObs] = useState(notaInicial);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const raiz = useRef<HTMLElement>(null);
  useEffect(() => {
    // Ao abrir, garante que o formulário apareça inteiro na tela.
    if (aberto) raiz.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [aberto]);

  const vencido = estaVencido(plano);
  const atraso = diasDeAtraso(plano);
  const corPrioridade = ACTION_PLAN_PRIORITY_COLOR[plano.prioridade] ?? "#6D6E71";
  const corStatus = ACTION_PLAN_STATUS_COLOR[plano.status] ?? "#6D6E71";
  const sugestao = actionSuggestion(plano.perguntaKey, plano.secao, plano.perguntaLabel);

  const alterado =
    status !== plano.status ||
    responsavel.trim() !== (plano.responsavel ?? "").trim() ||
    prazo !== plano.prazo ||
    obs.trim() !== notaInicial.trim();

  async function salvar() {
    setMsg(null);
    if (!prazo) {
      setMsg({ tipo: "erro", texto: "Informe o prazo do plano." });
      return;
    }
    // Regra do app original: mudar o prazo ou reprogramar exige registrar o motivo.
    if ((status === "Reprogramado" || prazo !== plano.prazo) && !obs.trim()) {
      setMsg({ tipo: "erro", texto: "Prazo alterado ou plano reprogramado: registre o motivo no acompanhamento." });
      return;
    }
    setSalvando(true);
    try {
      await onSalvar(plano.id, {
        status,
        responsavel: responsavel.trim(),
        prazo,
        observacoes: obs.trim() || plano.observacoes,
      });
      setMsg({ tipo: "ok", texto: "Plano atualizado." });
    } catch {
      setMsg({ tipo: "erro", texto: "Não foi possível salvar. Tente novamente." });
    } finally {
      setSalvando(false);
    }
  }

  const historico = (plano.historicoAcompanhamento ?? "").split("\n").filter(Boolean);

  return (
    <article ref={raiz} className={`plano${aberto ? " plano-aberto" : ""}`} style={{ "--barra": corPrioridade } as CSSProperties}>
      <button type="button" className="plano-topo" aria-expanded={aberto} onClick={onAlternar}>
        <span className="plano-seta" aria-hidden="true">›</span>
        <span className="plano-principal">
          <span className="plano-contexto">
            {plano.lojaId} · {plano.secao}
          </span>
          <span className="plano-titulo">{plano.perguntaLabel}</span>
          <span className="plano-meta">
            <span>
              Nota <strong>{plano.nota.toFixed(1)}</strong>
            </span>
            <span>
              Responsável <strong>{plano.responsavel || "Não definido"}</strong>
            </span>
            <span>
              Prazo <strong>{formatarDataBR(plano.prazo)}</strong>
              {vencido && (
                <em className="texto-alerta">
                  {" "}
                  · há {atraso} {atraso === 1 ? "dia" : "dias"} de atraso
                </em>
              )}
            </span>
          </span>
        </span>
        <span className="plano-selos">
          <span className="selo" style={{ background: corPrioridade }}>
            {plano.prioridade}
          </span>
          <span className="selo selo-suave">
            <i className="selo-ponto" style={{ background: corStatus }} />
            {plano.status}
          </span>
          {vencido && <span className="selo selo-alerta">Vencido</span>}
        </span>
      </button>

      {aberto && (
        <div className="plano-corpo">
          <section className="painel-sugestao">
            <h4>Ação sugerida</h4>
            <p>{sugestao.acao}</p>
            <h4>Evidência esperada</h4>
            <p>{sugestao.evidencia}</p>
          </section>

          {podeEditar ? (
            <form
              className="form-plano"
              onSubmit={(e) => {
                e.preventDefault();
                salvar();
              }}
            >
              <div className="campos-linha">
                <label className="campo">
                  <span>Status</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value as PlanoAcao["status"])}>
                    {ACTION_PLAN_STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  <span>Responsável</span>
                  <input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} />
                </label>
                <label className="campo">
                  <span>Prazo</span>
                  <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
                </label>
              </div>
              <label className="campo">
                <span>Plano definido e acompanhamento</span>
                <textarea
                  rows={4}
                  value={obs}
                  onChange={(e) => setObs(e.target.value)}
                  placeholder="Descreva o plano combinado com a gerente: o que será feito, quem fará, até quando e qual evidência deve ser apresentada."
                />
              </label>
              {msg && (
                <p className={msg.tipo === "ok" ? "aviso-ok" : "aviso-erro"} role="status">
                  {msg.texto}
                </p>
              )}
              <div className="form-acoes">
                <button type="submit" disabled={!alterado || salvando}>
                  {salvando ? "Salvando..." : "Salvar atualização"}
                </button>
                {!alterado && !msg && <span className="dica">Nenhuma alteração para salvar</span>}
              </div>
            </form>
          ) : (
            <section className="painel-leitura">
              <h4>Acompanhamento</h4>
              <p>{notaInicial || "Nenhum acompanhamento registrado ainda."}</p>
              <p className="dica">Gestoras visualizam os planos. Alterações ficam com a supervisora ou o admin.</p>
            </section>
          )}

          <details className="plano-detalhes">
            <summary>Detalhes do plano</summary>
            <dl>
              {plano.problema && (<><dt>Problema</dt><dd>{plano.problema}</dd></>)}
              {plano.impacto && (<><dt>Impacto</dt><dd>{plano.impacto}</dd></>)}
              {plano.acaoRecomendada && (<><dt>Ação recomendada</dt><dd>{plano.acaoRecomendada}</dd></>)}
              {plano.criterioValidacao && (<><dt>Critério de validação</dt><dd>{plano.criterioValidacao}</dd></>)}
              {historico.length > 0 && (
                <>
                  <dt>Histórico de acompanhamento</dt>
                  <dd>
                    <ul>
                      {historico.map((linha, i) => (
                        <li key={i}>{linha}</li>
                      ))}
                    </ul>
                  </dd>
                </>
              )}
            </dl>
          </details>
        </div>
      )}
    </article>
  );
}
