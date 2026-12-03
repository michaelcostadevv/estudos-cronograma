// Celular: o app não fica rodando em segundo plano, então os avisos são calculados
// com antecedência e agendados no sistema (notificações locais).
import { hojeStr, somarDias, deStr, minutosDoDia, formatarMin } from './datas.js';
import { revisoesPendentes } from './revisoes.js';
import { minutosNoPeriodo } from './estatisticas.js';
import { emNaoPerturbe } from './avisos.js';

// O iOS guarda no máximo 64 notificações pendentes por app.
export const LIMITE_AVISOS = 60;

const emMinutos = (diaStr, min) => {
  const d = deStr(diaStr);
  d.setMinutes(min);
  return d;
};

// Retorna [{ chave, em: Date, titulo, corpo, materiaId? }] ordenado por horário.
export function planejarAvisos(dados, agora, dias = 7) {
  const { config } = dados;
  const materias = new Map(dados.materias.map((m) => [m.id, m]));
  const hoje = hojeStr(agora);
  const lista = [];

  for (let i = 0; i < dias; i++) {
    const dia = somarDias(hoje, i);
    const semana = deStr(dia).getDay();

    for (const b of dados.blocos) {
      if (b.dia !== semana) continue;
      const ini = minutosDoDia(b.inicio);
      const nome = materias.get(b.materiaId)?.nome || 'Estudo';
      const corpo = `${b.inicio} – ${b.fim}${b.nota ? ' · ' + b.nota : ''}`;
      const antes = b.avisoAntesMin ?? config.avisos.antesMin;
      if (antes > 0) {
        lista.push({ chave: `${b.id}|${dia}|antes`, em: emMinutos(dia, ini - antes), titulo: `Em ${antes} min: ${nome}`, corpo, materiaId: b.materiaId });
      }
      if (config.avisos.noInicio) {
        lista.push({ chave: `${b.id}|${dia}|inicio`, em: emMinutos(dia, ini), titulo: `Hora de estudar: ${nome}`, corpo, materiaId: b.materiaId });
      }
    }

    const { revisoes, tarefas, metaDiaria } = config.avisos;
    if (revisoes?.ativo) {
      const n = revisoesPendentes(dados.revisoes, dia).length;
      if (n) lista.push({ chave: `revisoes|${dia}|diario`, em: emMinutos(dia, minutosDoDia(revisoes.hora)), titulo: 'Revisões para hoje', corpo: `Você tem ${n} revisão(ões) pendente(s).` });
    }
    if (tarefas?.ativo) {
      const n = dados.tarefas.filter((t) => !t.concluidaEm && t.entrega && t.entrega <= dia).length;
      if (n) lista.push({ chave: `tarefas|${dia}|diario`, em: emMinutos(dia, minutosDoDia(tarefas.hora)), titulo: 'Tarefas com prazo', corpo: `${n} tarefa(s) vencendo hoje ou atrasada(s).` });
    }
    if (metaDiaria?.ativo && config.metaDiariaMin > 0) {
      const feito = minutosNoPeriodo(dados.sessoes, dia, dia);
      if (feito < config.metaDiariaMin) {
        lista.push({ chave: `metaDiaria|${dia}|diario`, em: emMinutos(dia, minutosDoDia(metaDiaria.hora)), titulo: 'Meta do dia ainda não cumprida',
          corpo: `Faltam ${formatarMin(config.metaDiariaMin - feito)} para sua meta diária.` });
      }
    }
  }

  return lista
    .filter((a) => a.em > agora && !emNaoPerturbe(config, a.em))
    .sort((a, b) => a.em - b.em)
    .slice(0, LIMITE_AVISOS);
}

// Id numérico estável (as notificações locais exigem inteiro de 32 bits).
export function idAviso(chave) {
  let h = 0;
  for (let i = 0; i < chave.length; i++) h = (Math.imul(31, h) + chave.charCodeAt(i)) | 0;
  return Math.abs(h) % 2_000_000_000 + 1000; // 1–999 ficam reservados (pomodoro, teste)
}
