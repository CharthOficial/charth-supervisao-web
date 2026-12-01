"use client";

import { useEffect, useState } from "react";
import ProtectedRoute from "../../components/ProtectedRoute";
import Sidebar from "../../components/Sidebar";
import Header from "../../components/Header";
import PlanosDeAcaoView from "../../components/PlanosDeAcaoView";
import { atualizarPlanoDeAcao, listarPlanosDeAcao } from "../../lib/firestore-queries";
import type { AtualizacaoPlano } from "../../lib/planosUtils";
import type { PlanoAcao, Usuario } from "../../lib/types";

export default function PlanosDeAcaoPage() {
  return <ProtectedRoute>{(usuario) => <Conteudo usuario={usuario} />}</ProtectedRoute>;
}

function Conteudo({ usuario }: { usuario: Usuario }) {
  const [planos, setPlanos] = useState<PlanoAcao[] | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    listarPlanosDeAcao(usuario)
      .then(setPlanos)
      .catch(() => setErro(true));
  }, [usuario]);

  async function salvar(id: string, dados: AtualizacaoPlano) {
    const atual = planos?.find((p) => p.id === id);
    await atualizarPlanoDeAcao(id, dados, usuario.nome, atual);
    setPlanos((prev) => prev?.map((p) => (p.id === id ? { ...p, ...dados } : p)) ?? prev);
  }

  return (
    <div className="layout-autenticado">
      <Sidebar usuario={usuario} />
      <main className="conteudo">
        <Header
          title="Planos de Ação"
          subtitle="Acompanhamento das pendências geradas por notas abaixo do padrão."
        />
        {erro ? (
          <p className="aviso-erro">Não foi possível carregar os planos. Recarregue a página.</p>
        ) : planos === null ? (
          <p>Carregando...</p>
        ) : (
          <PlanosDeAcaoView planos={planos} podeEditar={usuario.perfil !== "gestora"} onSalvar={salvar} />
        )}
      </main>
    </div>
  );
}
