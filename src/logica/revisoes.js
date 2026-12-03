import { somarDias } from './datas.js';

export function gerarRevisoes(tarefa, dataConclusao, diasPadrao) {
  const dias = Array.isArray(tarefa.revisoesDias) ? tarefa.revisoesDias : diasPadrao;
  return dias.map((n) => ({
    id: crypto.randomUUID(),
    tarefaId: tarefa.id,
    data: somarDias(dataConclusao, n),
    feitaEm: null,
  }));
}

export function revisoesPendentes(revisoes, hoje) {
  return revisoes
    .filter((r) => !r.feitaEm && r.data <= hoje)
    .sort((a, b) => a.data.localeCompare(b.data));
}

export function removerPendentesDaTarefa(revisoes, tarefaId) {
  return revisoes.filter((r) => r.tarefaId !== tarefaId || r.feitaEm);
}
