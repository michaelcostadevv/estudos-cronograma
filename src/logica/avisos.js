import { hojeStr, minutosDoDia, formatarMin } from './datas.js';
import { revisoesPendentes } from './revisoes.js';
import { minutosNoPeriodo } from './estatisticas.js';

const JANELA_MIN = 5;
const SETE_DIAS_MS = 7 * 86400000;

export function emNaoPerturbe(config, agora) {
  const np = config.avisos.naoPerturbe;
  if (!np?.ativo) return false;
  const m = agora.getHours() * 60 + agora.getMinutes();
  const de = minutosDoDia(np.de);
  const ate = minutosDoDia(np.ate);
  if (de === ate) return false;
  return de < ate ? m >= de && m < ate : m >= de || m < ate;
}

export function avisosDevidos(dados, agora) {
  const { config } = dados;
  if (emNaoPerturbe(config, agora)) return [];
  const hoje = hojeStr(agora);
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const naJanela = (inicio, duracao) => agoraMin >= inicio && agoraMin < inicio + duracao;
  const materias = new Map(dados.materias.map((m) => [m.id, m]));
  const lista = [];

  for (const b of dados.blocos) {
    if (b.dia !== agora.getDay()) continue;
    const ini = minutosDoDia(b.inicio);
    const nome = materias.get(b.materiaId)?.nome || 'Estudo';
    const corpo = `${b.inicio} – ${b.fim}${b.nota ? ' · ' + b.nota : ''}`;
    const antes = b.avisoAntesMin ?? config.avisos.antesMin;
    if (antes > 0 && naJanela(ini - antes, antes)) {
      lista.push({ chave: `${b.id}|${hoje}|antes`, titulo: `Em ${ini - agoraMin} min: ${nome}`, corpo, materiaId: b.materiaId });
    }
    if (config.avisos.noInicio && naJanela(ini, JANELA_MIN)) {
      lista.push({ chave: `${b.id}|${hoje}|inicio`, titulo: `Hora de estudar: ${nome}`, corpo, materiaId: b.materiaId });
    }
  }

  const { revisoes, tarefas, metaDiaria } = config.avisos;
  if (revisoes?.ativo && naJanela(minutosDoDia(revisoes.hora), JANELA_MIN)) {
    const n = revisoesPendentes(dados.revisoes, hoje).length;
    if (n) lista.push({ chave: `revisoes|${hoje}|diario`, titulo: 'Revisões para hoje', corpo: `Você tem ${n} revisão(ões) pendente(s).` });
  }
  if (tarefas?.ativo && naJanela(minutosDoDia(tarefas.hora), JANELA_MIN)) {
    const n = dados.tarefas.filter((t) => !t.concluidaEm && t.entrega && t.entrega <= hoje).length;
    if (n) lista.push({ chave: `tarefas|${hoje}|diario`, titulo: 'Tarefas com prazo', corpo: `${n} tarefa(s) vencendo hoje ou atrasada(s).` });
  }
  if (metaDiaria?.ativo && config.metaDiariaMin > 0 && naJanela(minutosDoDia(metaDiaria.hora), JANELA_MIN)) {
    const feito = minutosNoPeriodo(dados.sessoes, hoje, hoje);
    if (feito < config.metaDiariaMin) {
      lista.push({ chave: `metaDiaria|${hoje}|diario`, titulo: 'Meta do dia ainda não cumprida',
        corpo: `Faltam ${formatarMin(config.metaDiariaMin - feito)} para sua meta diária.` });
    }
  }

  return lista.filter((a) => !dados.avisosEnviados[a.chave]);
}

export function limparEnviados(enviados, agora) {
  const limite = agora.getTime() - SETE_DIAS_MS;
  return Object.fromEntries(Object.entries(enviados).filter(([, iso]) => new Date(iso).getTime() >= limite));
}
