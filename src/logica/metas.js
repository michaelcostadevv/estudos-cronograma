import { dataDeIso, inicioSemana, inicioMes, fimMes, somarDias } from './datas.js';
import { minutosNoPeriodo, sequenciaAtual } from './estatisticas.js';

export const TIPOS_META = {
  horas: { nome: 'Horas estudadas', unidade: 'horas' },
  tarefas: { nome: 'Tarefas concluídas', unidade: 'tarefas' },
  sequencia: { nome: 'Dias seguidos', unidade: 'dias' },
  pomodoros: { nome: 'Ciclos de Pomodoro', unidade: 'ciclos' },
  revisoes: { nome: 'Revisões feitas', unidade: 'revisões' },
};

export const PERIODOS_META = { dia: 'Diária', semana: 'Semanal', mes: 'Mensal', data: 'Até uma data' };

export function periodoAtual(meta, hoje) {
  switch (meta.periodo) {
    case 'dia': return { de: hoje, ate: hoje };
    case 'semana': { const de = inicioSemana(hoje); return { de, ate: somarDias(de, 6) }; }
    case 'mes': return { de: inicioMes(hoje), ate: fimMes(hoje) };
    case 'data':
      if (!meta.dataFim || meta.dataFim < hoje) return null;
      return { de: dataDeIso(meta.criadaEm), ate: meta.dataFim };
    default: return null;
  }
}

const noPeriodo = (iso, p) => {
  if (!iso) return false;
  const d = dataDeIso(iso);
  return d >= p.de && d <= p.ate;
};

export function progressoMeta(meta, dados, hoje) {
  const p = periodoAtual(meta, hoje);
  let atual = 0;
  if (p) {
    const mat = meta.materiaId || null;
    switch (meta.tipo) {
      case 'horas':
        atual = minutosNoPeriodo(dados.sessoes, p.de, p.ate, mat);
        break;
      case 'tarefas':
        atual = dados.tarefas.filter((t) => noPeriodo(t.concluidaEm, p) && (!mat || t.materiaId === mat)).length;
        break;
      case 'pomodoros':
        atual = dados.sessoes.filter((s) => s.tipo === 'pomodoro' && s.minutos > 0 && noPeriodo(s.inicio, p) && (!mat || s.materiaId === mat)).length;
        break;
      case 'revisoes': {
        const tarefas = new Map(dados.tarefas.map((t) => [t.id, t]));
        atual = dados.revisoes.filter((r) => noPeriodo(r.feitaEm, p) && (!mat || tarefas.get(r.tarefaId)?.materiaId === mat)).length;
        break;
      }
      case 'sequencia':
        atual = sequenciaAtual(dados.sessoes, hoje);
        break;
    }
  }
  const alvo = meta.alvo;
  const pct = alvo > 0 ? Math.min(100, Math.round((atual / alvo) * 100)) : 0;
  return { atual, alvo, pct, cumprida: alvo > 0 && atual >= alvo };
}

export function atualizarCumpridas(dados, hoje) {
  const novas = [];
  for (const meta of dados.metas) {
    const p = periodoAtual(meta, hoje);
    if (!p) continue;
    if (meta.cumpridas.includes(p.de)) continue;
    if (progressoMeta(meta, dados, hoje).cumprida) {
      meta.cumpridas.push(p.de);
      novas.push(meta.id);
    }
  }
  return novas;
}

export function metaAtiva(meta, hoje) {
  return periodoAtual(meta, hoje) !== null;
}
