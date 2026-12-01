import { formatarDataBR, hojeLocal, parseDataLocal } from "./dateUtils";
import type { PlanoAcao } from "./types";

/** Texto que o sistema grava em `observacoes` quando gera o plano. A tela mostra o campo
 *  vazio nesse caso (o plano real é escrito pela supervisora), igual ao app original. */
export const NOTA_PADRAO = "Plano de ação gerado automaticamente por nota abaixo do padrão.";

export type AtualizacaoPlano = Pick<PlanoAcao, "status" | "responsavel" | "prazo" | "observacoes">;

export const STATUS_ENCERRADOS = ["Concluído", "Cancelado"];
const ORDEM_PRIORIDADE: Record<string, number> = { Alta: 0, Média: 1, Baixa: 2, Monitoramento: 3 };

export function estaEncerrado(p: PlanoAcao): boolean {
  return STATUS_ENCERRADOS.includes(p.status);
}

export function estaVencido(p: PlanoAcao): boolean {
  if (estaEncerrado(p) || !p.prazo) return false;
  return parseDataLocal(p.prazo) < hojeLocal();
}

export function diasDeAtraso(p: PlanoAcao): number {
  if (!estaVencido(p)) return 0;
  return Math.round((hojeLocal().getTime() - parseDataLocal(p.prazo).getTime()) / 86400000);
}

export type Ordem = "padrao" | "prazo" | "nota" | "loja";

export interface Filtros {
  busca: string;
  lojas: string[];
  status: string[];
  prioridades: string[];
  soVencidos: boolean;
  ordem: Ordem;
}

/** Estado inicial: planos em aberto (igual ao filtro padrão do app original). */
export const FILTROS_PADRAO: Filtros = {
  busca: "",
  lojas: [],
  status: ["Aberto", "Em andamento", "Reprogramado"],
  prioridades: [],
  soVencidos: false,
  ordem: "padrao",
};

export const ROTULOS_ORDEM: Record<Ordem, string> = {
  padrao: "Vencidos e prioridade primeiro",
  prazo: "Prazo mais antigo",
  nota: "Menor nota",
  loja: "Loja (A–Z)",
};

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Lista vazia numa dimensão = sem filtro (mostra tudo). `ignorar` serve para contar
 *  quantos planos cada botão traria, sem considerar o filtro do próprio grupo. */
export function filtrar(
  planos: PlanoAcao[],
  f: Filtros,
  ignorar?: "loja" | "status" | "prioridade"
): PlanoAcao[] {
  const termo = normalizar(f.busca.trim());
  return planos.filter((p) => {
    if (ignorar !== "loja" && f.lojas.length && !f.lojas.includes(p.lojaId)) return false;
    if (ignorar !== "status" && f.status.length && !f.status.includes(p.status)) return false;
    if (ignorar !== "prioridade" && f.prioridades.length && !f.prioridades.includes(p.prioridade)) return false;
    if (f.soVencidos && !estaVencido(p)) return false;
    if (termo) {
      const texto = normalizar([p.perguntaLabel, p.secao, p.lojaId, p.responsavel, p.observacoes].join(" "));
      if (!texto.includes(termo)) return false;
    }
    return true;
  });
}

export function ordenar(planos: PlanoAcao[], ordem: Ordem): PlanoAcao[] {
  const lista = [...planos];
  const porPrazo = (a: PlanoAcao, b: PlanoAcao) => (a.prazo || "9999").localeCompare(b.prazo || "9999");
  switch (ordem) {
    case "prazo":
      return lista.sort(porPrazo);
    case "nota":
      return lista.sort((a, b) => a.nota - b.nota || porPrazo(a, b));
    case "loja":
      return lista.sort((a, b) => a.lojaId.localeCompare(b.lojaId, "pt-BR") || porPrazo(a, b));
    default:
      return lista.sort(
        (a, b) =>
          Number(estaVencido(b)) - Number(estaVencido(a)) ||
          (ORDEM_PRIORIDADE[a.prioridade] ?? 9) - (ORDEM_PRIORIDADE[b.prioridade] ?? 9) ||
          porPrazo(a, b)
      );
  }
}

/** CSV para o Excel em português: separador ";", acentos preservados (BOM) e proteção
 *  contra "injeção de fórmula" (células que começam com = + - @). */
export function planosParaCsv(planos: PlanoAcao[]): string {
  const cabecalho = ["Loja", "Seção", "Ponto de atenção", "Nota", "Prioridade", "Responsável", "Prazo", "Status", "Observações"];
  const linhas = planos.map((p) => [
    p.lojaId,
    p.secao,
    p.perguntaLabel,
    String(p.nota).replace(".", ","),
    p.prioridade,
    p.responsavel ?? "",
    formatarDataBR(p.prazo),
    p.status,
    p.observacoes ?? "",
  ]);
  const celula = (v: string) => {
    const seguro = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${seguro.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + [cabecalho, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
}
