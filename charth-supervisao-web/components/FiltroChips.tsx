"use client";

export interface OpcaoFiltro {
  valor: string;
  rotulo?: string;
  cor?: string;
  contagem?: number;
}

/** Linha de filtro com botões liga/desliga (no lugar da lista de seleção múltipla do
 *  navegador). Nenhum botão ligado = sem filtro naquele grupo. */
export default function FiltroChips({
  rotulo,
  opcoes,
  selecionados,
  onAlternar,
}: {
  rotulo: string;
  opcoes: OpcaoFiltro[];
  selecionados: string[];
  onAlternar: (valor: string) => void;
}) {
  return (
    <div className="filtros-linha">
      <span className="filtros-rotulo">{rotulo}</span>
      <div className="chips">
        {opcoes.map((o) => {
          const ativo = selecionados.includes(o.valor);
          return (
            <button
              key={o.valor}
              type="button"
              className={`chip${ativo ? " chip-on" : ""}`}
              aria-pressed={ativo}
              onClick={() => onAlternar(o.valor)}
            >
              {o.cor && <span className="chip-ponto" style={{ background: o.cor }} />}
              {o.rotulo ?? o.valor}
              {o.contagem !== undefined && <span className="chip-n">{o.contagem}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
