// src/logica/padrao.js
var PADRAO = {
  tema: "sistema",
  corDestaque: "#6366f1",
  telasOcultas: [],
  telaInicial: "hoje",
  revisoesDias: [1, 7, 30],
  metaDiariaMin: 0,
  pomodoro: { foco: 25, pausaCurta: 5, pausaLonga: 15, ciclosAteLonga: 4, som: true, notificacao: true, autoIniciar: false },
  avisos: {
    antesMin: 10,
    noInicio: true,
    revisoes: { ativo: true, hora: "08:00" },
    tarefas: { ativo: true, hora: "08:00" },
    metaDiaria: { ativo: false, hora: "20:00" },
    naoPerturbe: { ativo: false, de: "23:00", ate: "07:00" }
  },
  bandeja: true,
  iniciarComWindows: false,
  conquistas: { ativas: true, avisos: true },
  diasVisiveis: [1, 2, 3, 4, 5, 6, 0]
};
function dadosVazios() {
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
    avisosEnviados: {}
  };
}

// src/logica/normalizar.js
var ehObjeto = (v) => v && typeof v === "object" && !Array.isArray(v);
function mesclar(padrao, valor) {
  if (!ehObjeto(padrao)) return valor === void 0 ? padrao : valor;
  const saida = { ...padrao };
  if (!ehObjeto(valor)) return saida;
  for (const [k, v] of Object.entries(valor)) {
    saida[k] = k in padrao ? mesclar(padrao[k], v) : v;
  }
  return saida;
}
function normalizar(bruto) {
  const base = dadosVazios();
  const b = ehObjeto(bruto) ? bruto : {};
  const d = { ...base, ...b };
  d.config = mesclar(base.config, b.config);
  for (const k of ["materias", "blocos", "tarefas", "revisoes", "sessoes", "metas"]) {
    d[k] = Array.isArray(b[k]) ? b[k] : [];
  }
  for (const m of d.metas) if (!Array.isArray(m.cumpridas)) m.cumpridas = [];
  d.conquistas = ehObjeto(b.conquistas) ? b.conquistas : {};
  d.avisosEnviados = ehObjeto(b.avisosEnviados) ? b.avisosEnviados : {};
  d.versao = 1;
  return d;
}

// src/logica/datas.js
var pad = (n) => String(n).padStart(2, "0");
function paraStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function hojeStr(agora = /* @__PURE__ */ new Date()) {
  return paraStr(agora);
}
function minutosDoDia(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}
function dataDeIso(iso) {
  return paraStr(new Date(iso));
}
function formatarMin(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h && m) return `${h}h ${m}min`;
  if (h) return `${h}h`;
  return `${m}min`;
}

// src/logica/revisoes.js
function revisoesPendentes(revisoes, hoje) {
  return revisoes.filter((r) => !r.feitaEm && r.data <= hoje).sort((a, b) => a.data.localeCompare(b.data));
}

// src/logica/estatisticas.js
var validas = (sessoes) => sessoes.filter((s) => s.minutos > 0);
function minutosNoPeriodo(sessoes, de, ate, materiaId) {
  let total = 0;
  for (const s of validas(sessoes)) {
    const dia = dataDeIso(s.inicio);
    if (dia < de || dia > ate) continue;
    if (materiaId && s.materiaId !== materiaId) continue;
    total += s.minutos;
  }
  return total;
}

// src/logica/avisos.js
var JANELA_MIN = 5;
var SETE_DIAS_MS = 7 * 864e5;
function emNaoPerturbe(config, agora) {
  const np = config.avisos.naoPerturbe;
  if (!np?.ativo) return false;
  const m = agora.getHours() * 60 + agora.getMinutes();
  const de = minutosDoDia(np.de);
  const ate = minutosDoDia(np.ate);
  if (de === ate) return false;
  return de < ate ? m >= de && m < ate : m >= de || m < ate;
}
function avisosDevidos(dados2, agora) {
  const { config } = dados2;
  if (emNaoPerturbe(config, agora)) return [];
  const hoje = hojeStr(agora);
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const naJanela = (inicio, duracao) => agoraMin >= inicio && agoraMin < inicio + duracao;
  const materias = new Map(dados2.materias.map((m) => [m.id, m]));
  const lista = [];
  for (const b of dados2.blocos) {
    if (b.dia !== agora.getDay()) continue;
    const ini = minutosDoDia(b.inicio);
    const nome = materias.get(b.materiaId)?.nome || "Estudo";
    const corpo = `${b.inicio} \u2013 ${b.fim}${b.nota ? " \xB7 " + b.nota : ""}`;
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
    const n = revisoesPendentes(dados2.revisoes, hoje).length;
    if (n) lista.push({ chave: `revisoes|${hoje}|diario`, titulo: "Revis\xF5es para hoje", corpo: `Voc\xEA tem ${n} revis\xE3o(\xF5es) pendente(s).` });
  }
  if (tarefas?.ativo && naJanela(minutosDoDia(tarefas.hora), JANELA_MIN)) {
    const n = dados2.tarefas.filter((t) => !t.concluidaEm && t.entrega && t.entrega <= hoje).length;
    if (n) lista.push({ chave: `tarefas|${hoje}|diario`, titulo: "Tarefas com prazo", corpo: `${n} tarefa(s) vencendo hoje ou atrasada(s).` });
  }
  if (metaDiaria?.ativo && config.metaDiariaMin > 0 && naJanela(minutosDoDia(metaDiaria.hora), JANELA_MIN)) {
    const feito = minutosNoPeriodo(dados2.sessoes, hoje, hoje);
    if (feito < config.metaDiariaMin) {
      lista.push({
        chave: `metaDiaria|${hoje}|diario`,
        titulo: "Meta do dia ainda n\xE3o cumprida",
        corpo: `Faltam ${formatarMin(config.metaDiariaMin - feito)} para sua meta di\xE1ria.`
      });
    }
  }
  return lista.filter((a) => !dados2.avisosEnviados[a.chave]);
}
function limparEnviados(enviados, agora) {
  const limite = agora.getTime() - SETE_DIAS_MS;
  return Object.fromEntries(Object.entries(enviados).filter(([, iso]) => new Date(iso).getTime() >= limite));
}

// src/main/agendador.js
var INTERVALO_MS = 3e4;
function iniciarAgendador({ obterDados, aoAvisar, salvar }) {
  const verificar = () => {
    const dados2 = obterDados();
    if (!dados2) return;
    const agora = /* @__PURE__ */ new Date();
    const avisos = avisosDevidos(dados2, agora);
    if (!avisos.length) return;
    for (const a of avisos) {
      dados2.avisosEnviados[a.chave] = agora.toISOString();
      aoAvisar(a);
    }
    dados2.avisosEnviados = limparEnviados(dados2.avisosEnviados, agora);
    salvar();
  };
  verificar();
  const id = setInterval(verificar, INTERVALO_MS);
  return { verificar, parar: () => clearInterval(id) };
}

// web/api-web.js
var CHAVE = "estudos-cronograma:dados";
var CHAVE_BACKUP = "estudos-cronograma:backup";
var dados = null;
var aoAbrirPomodoro = () => {
};
var aoSegundoPlano = null;
var lerChave = (k) => normalizar(JSON.parse(localStorage.getItem(k)));
function carregar() {
  try {
    if (localStorage.getItem(CHAVE) === null) return { dados: dadosVazios() };
  } catch {
    return { dados: dadosVazios(), aviso: "O navegador est\xE1 bloqueando o armazenamento local. Seus dados n\xE3o ser\xE3o salvos." };
  }
  try {
    const d = lerChave(CHAVE);
    localStorage.setItem(CHAVE_BACKUP, JSON.stringify(d));
    return { dados: d };
  } catch {
    try {
      localStorage.setItem(`estudos-cronograma:corrompido-${Date.now()}`, localStorage.getItem(CHAVE));
    } catch {
    }
    try {
      return { dados: lerChave(CHAVE_BACKUP), aviso: "Seus dados estavam danificados e foram restaurados do \xFAltimo backup." };
    } catch {
      return { dados: dadosVazios(), aviso: "N\xE3o foi poss\xEDvel ler seus dados." };
    }
  }
}
function gravar() {
  localStorage.setItem(CHAVE, JSON.stringify(dados));
}
var suportaAvisos = "Notification" in window;
async function pedirPermissao() {
  if (!suportaAvisos) return false;
  if (Notification.permission === "default") await Notification.requestPermission();
  return Notification.permission === "granted";
}
async function mostrarNotificacao(titulo, corpo, materiaId) {
  if (!await pedirPermissao()) return;
  const opcoes = { body: corpo, icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { materiaId } };
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
  if (reg) return reg.showNotification(titulo, opcoes);
  const n = new Notification(titulo, opcoes);
  n.onclick = () => {
    window.focus();
    if (materiaId !== void 0) aoAbrirPomodoro(materiaId);
    n.close();
  };
}
navigator.serviceWorker?.addEventListener("message", (e) => {
  if (e.data?.tipo === "abrir-pomodoro") aoAbrirPomodoro(e.data.materiaId);
});
if (suportaAvisos && Notification.permission === "default") {
  document.addEventListener("click", () => pedirPermissao(), { once: true, capture: true });
}
function exportar(d) {
  const blob = new Blob([JSON.stringify(d, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `estudos-backup-${hojeStr()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  return Promise.resolve(true);
}
function importar() {
  return new Promise((resolve) => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "application/json,.json";
    inp.addEventListener("change", async () => {
      const f = inp.files?.[0];
      if (!f) return resolve(null);
      try {
        const bruto = JSON.parse(await f.text());
        if (!bruto || typeof bruto !== "object" || !("config" in bruto || "materias" in bruto)) return resolve({ erro: "Arquivo n\xE3o parece um backup deste app." });
        resolve({ dados: normalizar(bruto) });
      } catch {
        resolve({ erro: "N\xE3o foi poss\xEDvel ler o arquivo (JSON inv\xE1lido)." });
      }
    });
    inp.addEventListener("cancel", () => resolve(null));
    inp.click();
  });
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") aoSegundoPlano?.();
});
window.addEventListener("pagehide", () => aoSegundoPlano?.());
navigator.storage?.persist?.().catch(() => {
});
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service worker n\xE3o registrado", e));
}
document.documentElement.classList.add("web");
window.api = {
  plataforma: "web",
  async carregar() {
    const r = carregar();
    dados = r.dados;
    iniciarAgendador({
      obterDados: () => dados,
      salvar: () => {
        try {
          gravar();
        } catch {
        }
      },
      aoAvisar: (a) => {
        mostrarNotificacao(a.titulo, a.corpo, a.materiaId).catch(() => {
        });
      }
    });
    return r;
  },
  async salvar(novos) {
    const enviados = dados?.avisosEnviados ?? {};
    dados = normalizar(novos);
    dados.avisosEnviados = enviados;
    gravar();
  },
  notificar: (titulo, corpo) => {
    if (dados && emNaoPerturbe(dados.config, /* @__PURE__ */ new Date())) return;
    mostrarNotificacao(titulo, corpo).catch(() => {
    });
  },
  exportar,
  importar,
  aplicarConfigSistema: () => {
  },
  abrirPastaDados: () => {
  },
  aoAbrirPomodoro: (cb) => {
    aoAbrirPomodoro = cb;
  },
  aoAntesDeSair: () => {
  },
  prontoParaSair: () => {
  },
  aoSegundoPlano: (cb) => {
    aoSegundoPlano = cb;
  }
};
