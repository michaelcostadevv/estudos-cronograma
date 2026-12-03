import { dataDeIso, inicioSemana } from './datas.js';
import { recordeSequencia } from './estatisticas.js';

const validas = (d) => d.sessoes.filter((s) => s.minutos > 0);
const totalMin = (d) => validas(d).reduce((a, s) => a + s.minutos, 0);
const tarefasFeitas = (d) => d.tarefas.filter((t) => t.concluidaEm).length;
const revisoesFeitas = (d) => d.revisoes.filter((r) => r.feitaEm).length;
const metasCumpridas = (d) => d.metas.reduce((a, m) => a + (m.cumpridas?.length || 0), 0);
const pomodoros = (d) => validas(d).filter((s) => s.tipo === 'pomodoro').length;
const sim = (ok) => ({ atual: ok ? 1 : 0, alvo: 1 });

function maiorDiaMin(d) {
  const porDia = new Map();
  for (const s of validas(d)) {
    const dia = dataDeIso(s.inicio);
    porDia.set(dia, (porDia.get(dia) || 0) + s.minutos);
  }
  return Math.max(0, ...porDia.values());
}

function maxMateriasNaSemana(d) {
  const ids = new Set(d.materias.map((m) => m.id));
  const porSemana = new Map();
  for (const s of validas(d)) {
    if (!ids.has(s.materiaId)) continue;
    const sem = inicioSemana(dataDeIso(s.inicio));
    if (!porSemana.has(sem)) porSemana.set(sem, new Set());
    porSemana.get(sem).add(s.materiaId);
  }
  return Math.max(0, ...[...porSemana.values()].map((x) => x.size));
}

const nivel = (cat, icone, prefixo, alvos, valor, nome, desc) =>
  alvos.map((alvo) => ({
    id: `${prefixo}-${alvo}`,
    categoria: cat,
    icone,
    nome: nome(alvo),
    descricao: desc(alvo),
    progresso: (d) => ({ atual: valor(d), alvo }),
  }));

export const CATEGORIAS = ['Primeiros passos', 'Horas totais', 'Sequência de dias', 'Tarefas', 'Revisões', 'Metas', 'Especiais'];

export const CONQUISTAS = [
  { id: 'primeiro-pomodoro', categoria: 'Primeiros passos', icone: '🍅', nome: 'Primeiro foco', descricao: 'Conclua seu primeiro ciclo de Pomodoro', progresso: (d) => ({ atual: Math.min(1, pomodoros(d)), alvo: 1 }) },
  { id: 'primeira-tarefa', categoria: 'Primeiros passos', icone: '✅', nome: 'Primeira tarefa', descricao: 'Conclua sua primeira tarefa', progresso: (d) => ({ atual: Math.min(1, tarefasFeitas(d)), alvo: 1 }) },
  { id: 'primeira-meta', categoria: 'Primeiros passos', icone: '🎯', nome: 'Primeira meta', descricao: 'Crie sua primeira meta de estudo', progresso: (d) => sim(d.metas.length > 0) },
  ...nivel('Horas totais', '⏱️', 'horas', [1, 10, 50, 100, 500], (d) => totalMin(d) / 60,
    (n) => `${n} hora${n > 1 ? 's' : ''} de estudo`, (n) => `Acumule ${n}h de estudo no total`),
  ...nivel('Sequência de dias', '🔥', 'sequencia', [3, 7, 30, 100], (d) => recordeSequencia(d.sessoes),
    (n) => `${n} dias seguidos`, (n) => `Estude ${n} dias seguidos`),
  ...nivel('Tarefas', '📚', 'tarefas', [10, 50, 200], tarefasFeitas,
    (n) => `${n} tarefas`, (n) => `Conclua ${n} tarefas`),
  ...nivel('Revisões', '🔁', 'revisoes', [10, 50, 200], revisoesFeitas,
    (n) => `${n} revisões`, (n) => `Faça ${n} revisões`),
  ...nivel('Metas', '🏆', 'metas', [1, 10, 50], metasCumpridas,
    (n) => (n === 1 ? 'Meta cumprida' : `${n} metas cumpridas`), (n) => `Cumpra ${n} meta${n > 1 ? 's' : ''}`),
  { id: 'madrugador', categoria: 'Especiais', icone: '🌅', nome: 'Madrugador', descricao: 'Comece a estudar antes das 7h', progresso: (d) => sim(validas(d).some((s) => new Date(s.inicio).getHours() < 7)) },
  { id: 'coruja', categoria: 'Especiais', icone: '🦉', nome: 'Coruja', descricao: 'Estude depois das 23h', progresso: (d) => sim(validas(d).some((s) => new Date(s.inicio).getHours() >= 23)) },
  { id: 'maratona', categoria: 'Especiais', icone: '🏃', nome: 'Maratona', descricao: 'Estude 4h ou mais em um único dia', progresso: (d) => ({ atual: maiorDiaMin(d) / 60, alvo: 4 }) },
  { id: 'todas-materias', categoria: 'Especiais', icone: '🌈', nome: 'Todas as matérias', descricao: 'Estude todas as suas matérias (mín. 2) na mesma semana',
    progresso: (d) => ({ atual: d.materias.length >= 2 ? maxMateriasNaSemana(d) : 0, alvo: Math.max(2, d.materias.length) }) },
];

export function verificarConquistas(dados, agoraIso) {
  const novas = [];
  for (const c of CONQUISTAS) {
    if (dados.conquistas[c.id]) continue;
    const p = c.progresso(dados);
    if (p.atual >= p.alvo) {
      dados.conquistas[c.id] = agoraIso;
      novas.push(c.id);
    }
  }
  return novas;
}
