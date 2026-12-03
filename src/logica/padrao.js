// Valores padrão. Tudo aqui pode ser alterado pela pessoa nas Configurações.

export const PADRAO = {
  tema: 'sistema',
  corDestaque: '#6366f1',
  telasOcultas: [],
  telaInicial: 'hoje',
  revisoesDias: [1, 7, 30],
  metaDiariaMin: 0,
  pomodoro: { foco: 25, pausaCurta: 5, pausaLonga: 15, ciclosAteLonga: 4, som: true, notificacao: true, autoIniciar: false },
  avisos: {
    antesMin: 10,
    noInicio: true,
    revisoes: { ativo: true, hora: '08:00' },
    tarefas: { ativo: true, hora: '08:00' },
    metaDiaria: { ativo: false, hora: '20:00' },
    naoPerturbe: { ativo: false, de: '23:00', ate: '07:00' },
  },
  bandeja: true,
  iniciarComWindows: false,
  conquistas: { ativas: true, avisos: true },
  diasVisiveis: [1, 2, 3, 4, 5, 6, 0],
};

export function dadosVazios() {
  return {
    versao: 1,
    config: structuredClone(PADRAO),
    materias: [],
    blocos: [],
    tarefas: [],
    revisoes: [],
    sessoes: [],
    metas: [],
    conquistas: {},
    avisosEnviados: {},
  };
}
