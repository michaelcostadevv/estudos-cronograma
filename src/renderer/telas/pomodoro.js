import { estado, registrarSessao, aoSair } from '../estado.js';
import { abrirModal } from '../componentes/modal.js';
import { anel } from '../componentes/grafico.js';
import { toast } from '../componentes/toast.js';
import { esc, opcoesMaterias, corMateria, nomeMateria } from '../util.js';
import { hojeStr, formatarMin, deStr, minutosRegistraveis } from '../../logica/datas.js';
import { minutosNoPeriodo } from '../../logica/estatisticas.js';
import { navegar } from '../nav.js';

// Estado do timer vive no módulo e sobrevive à troca de telas.
const t = {
  modo: 'pomodoro', // 'pomodoro' | 'livre'
  fase: 'foco', // 'foco' | 'pausaCurta' | 'pausaLonga'
  rodando: false,
  fimEm: 0, // ms (pomodoro rodando)
  restanteMs: null, // ms (pomodoro pausado)
  ciclo: 0, // focos concluídos desde a última pausa longa
  materiaId: undefined,
  inicioFocoIso: null,
  acumuladoMs: 0, // livre: tempo acumulado antes do trecho atual / pomodoro: foco já decorrido antes de pausar
  trechoDesde: 0, // ms
};

const NOMES_FASE = { foco: 'Foco', pausaCurta: 'Pausa curta', pausaLonga: 'Pausa longa' };
let container = null;

const cfg = () => estado.dados.config.pomodoro;
const duracaoFase = (f) => (f === 'foco' ? cfg().foco : f === 'pausaCurta' ? cfg().pausaCurta : cfg().pausaLonga) * 60000;

function restante() {
  if (t.rodando) return Math.max(0, t.fimEm - Date.now());
  return t.restanteMs ?? duracaoFase(t.fase);
}
function decorridoLivre() {
  return t.acumuladoMs + (t.rodando ? Date.now() - t.trechoDesde : 0);
}
function focoDecorridoMs() {
  return t.acumuladoMs + (t.rodando ? Date.now() - t.trechoDesde : 0);
}

export function aoEntrar(params) {
  if (params && 'materiaId' in params && !t.rodando && !t.inicioFocoIso) t.materiaId = params.materiaId || '';
}

function materiaAtual() {
  if (t.materiaId === undefined) t.materiaId = estado.dados.materias[0]?.id || '';
  if (t.materiaId && !estado.dados.materias.some((m) => m.id === t.materiaId)) t.materiaId = '';
  return t.materiaId;
}

function bip() {
  if (!cfg().som) return;
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((atraso, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = i === 2 ? 880 : 660;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + atraso);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + atraso + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + atraso + 0.22);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + atraso);
      o.stop(ctx.currentTime + atraso + 0.25);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch { /* sem áudio */ }
}

// Celular: o fim da fase é agendado como notificação do sistema, para avisar mesmo com o app em segundo plano.
const ID_AVISO_FIM = 2;
function sincronizarAvisoFim() {
  if (!window.api.agendarAviso) return;
  if (t.rodando && t.modo === 'pomodoro' && cfg().notificacao) {
    const titulo = t.fase === 'foco' ? 'Foco concluído! 🍅' : 'Pausa terminada';
    const corpo = t.fase === 'foco' ? 'Hora da pausa.' : 'Bora voltar a estudar!';
    window.api.agendarAviso(ID_AVISO_FIM, new Date(t.fimEm), titulo, corpo);
  } else {
    window.api.cancelarAviso(ID_AVISO_FIM);
  }
}

function avisar(titulo, corpo) {
  bip();
  if (cfg().notificacao && !document.hasFocus() && !window.api.agendarAviso) window.api.notificar(titulo, corpo);
  toast(`${titulo} — ${corpo}`, 'sucesso', 5000);
}

function iniciar() {
  if (t.rodando) return;
  if (t.modo === 'livre') {
    if (!t.inicioFocoIso) t.inicioFocoIso = new Date().toISOString();
    t.trechoDesde = Date.now();
    t.rodando = true;
  } else {
    if (t.fase === 'foco' && !t.inicioFocoIso) { t.inicioFocoIso = new Date().toISOString(); t.acumuladoMs = 0; }
    t.fimEm = Date.now() + restante();
    t.trechoDesde = Date.now();
    t.restanteMs = null;
    t.rodando = true;
  }
  atualizarTela(true);
}

function pausar() {
  if (!t.rodando) return;
  if (t.modo === 'pomodoro') t.restanteMs = restante();
  t.acumuladoMs += Date.now() - t.trechoDesde;
  t.rodando = false;
  atualizarTela(true);
}

function terminarFase(concluida) {
  t.rodando = false;
  t.restanteMs = null;
  if (t.fase === 'foco') {
    const min = concluida ? cfg().foco : focoDecorridoMs() / 60000;
    if (t.inicioFocoIso) registrarSessao(materiaAtual(), t.inicioFocoIso, min, concluida ? 'pomodoro' : 'livre');
    t.inicioFocoIso = null;
    t.acumuladoMs = 0;
    if (concluida) t.ciclo++;
    const longa = t.ciclo >= cfg().ciclosAteLonga;
    if (longa) t.ciclo = 0;
    t.fase = longa ? 'pausaLonga' : 'pausaCurta';
    if (concluida) avisar('Foco concluído! 🍅', `Hora da ${longa ? 'pausa longa' : 'pausa'} (${formatarMin(duracaoFase(t.fase) / 60000)}).`);
  } else {
    t.fase = 'foco';
    if (concluida) avisar('Pausa terminada', 'Bora voltar a estudar!');
  }
  if (concluida && cfg().autoIniciar) iniciar();
  else atualizarTela(true);
}

function parar() {
  if (t.modo === 'livre') {
    const ms = decorridoLivre();
    t.rodando = false;
    if (t.inicioFocoIso && registrarSessao(materiaAtual(), t.inicioFocoIso, ms / 60000, 'livre')) toast(`Registrado: ${formatarMin(minutosRegistraveis(ms))} de ${nomeMateria(materiaAtual())}`, 'sucesso');
    else if (ms > 0) toast('Menos de 1 minuto — nada foi registrado.');
    t.inicioFocoIso = null;
    t.acumuladoMs = 0;
    atualizarTela(true);
    return;
  }
  if (t.fase === 'foco') {
    const min = focoDecorridoMs() / 60000;
    t.rodando = false;
    if (t.inicioFocoIso && registrarSessao(materiaAtual(), t.inicioFocoIso, min, 'livre')) {
      toast(`Foco interrompido: ${formatarMin(Math.floor(min))} registrados (não conta como ciclo).`);
    }
  }
  t.rodando = false;
  t.inicioFocoIso = null;
  t.acumuladoMs = 0;
  t.restanteMs = null;
  t.fase = 'foco';
  atualizarTela(true);
}

function mudarModo(modo) {
  if (t.rodando || t.inicioFocoIso) return toast('Pare o timer atual antes de trocar o modo.');
  t.modo = modo;
  t.fase = 'foco';
  t.restanteMs = null;
  t.acumuladoMs = 0;
  atualizarTela(true);
}

function fmt(ms) {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

function registrarManual() {
  abrirModal({
    titulo: 'Registrar estudo manual',
    campos: [
      { nome: 'materiaId', rotulo: 'Matéria', tipo: 'select', opcoes: opcoesMaterias(), valor: materiaAtual() },
      { nome: 'data', rotulo: 'Data', tipo: 'date', valor: hojeStr(), obrigatorio: true },
      { nome: 'hora', rotulo: 'Hora de início', tipo: 'time', valor: '08:00', obrigatorio: true },
      { nome: 'minutos', rotulo: 'Duração (minutos)', tipo: 'number', min: 1, max: 1440, valor: 60, obrigatorio: true },
    ],
    aoSalvar: (v) => {
      if (!v.minutos || v.minutos < 1 || v.minutos > 1440) return 'Informe uma duração entre 1 e 1440 minutos.';
      if (v.data > hojeStr()) return 'A data não pode ser no futuro.';
      const d = deStr(v.data);
      const [h, m] = v.hora.split(':').map(Number);
      d.setHours(h, m);
      registrarSessao(v.materiaId, d.toISOString(), v.minutos, 'manual');
      toast('Estudo registrado.', 'sucesso');
    },
  });
}

// Atualiza a tela (se visível) e o mini-timer do menu.
function atualizarTela(completo = false) {
  if (completo) sincronizarAvisoFim();
  const mini = document.getElementById('mini-timer');
  const ativo = t.rodando || t.inicioFocoIso;
  const txt = t.modo === 'livre' ? fmt(decorridoLivre()) : fmt(restante());
  if (mini) {
    mini.hidden = !ativo;
    mini.textContent = `${t.rodando ? '⏱' : '⏸'} ${txt}`;
  }
  if (!container || !container.isConnected || !container.querySelector('.pomo')) return;
  if (completo) return render(container);
  const tempo = container.querySelector('[data-tempo]');
  if (tempo) tempo.textContent = txt;
  const anelEl = container.querySelector('.anel-valor');
  if (anelEl && t.modo === 'pomodoro') {
    const c = Number(anelEl.getAttribute('stroke-dasharray'));
    anelEl.setAttribute('stroke-dashoffset', String(c * (restante() / duracaoFase(t.fase))));
  }
}

setInterval(() => {
  if (!t.rodando) return;
  if (t.modo === 'pomodoro' && restante() <= 0) terminarFase(true);
  else atualizarTela();
}, 250);

document.getElementById('mini-timer')?.addEventListener('click', () => navegar('pomodoro'));

// Ao fechar o app com o timer ativo, grava o tempo de foco já estudado.
export function gravarTimerAoSair() {
  if (!t.inicioFocoIso) return;
  const ms = t.modo === 'livre' ? decorridoLivre() : t.fase === 'foco' ? focoDecorridoMs() : 0;
  registrarSessao(materiaAtual(), t.inicioFocoIso, ms / 60000, 'livre');
  t.rodando = false;
  t.inicioFocoIso = null;
  t.acumuladoMs = 0;
}
aoSair(gravarTimerAoSair);

export function render(el) {
  container = el;
  const mat = materiaAtual();
  const cor = mat ? corMateria(mat) : 'var(--destaque)';
  const hoje = hojeStr();
  const hojeMat = minutosNoPeriodo(estado.dados.sessoes, hoje, hoje, mat || undefined);
  const ativo = t.rodando || t.inicioFocoIso;
  const frac = t.modo === 'pomodoro' ? restante() / duracaoFase(t.fase) : 1;
  const txt = t.modo === 'livre' ? fmt(decorridoLivre()) : fmt(restante());
  const corAnel = t.fase === 'foco' ? cor : '#10b981';
  const c = cfg();

  el.innerHTML = `
    <div class="cabecalho">
      <div><h1>${t.modo === 'pomodoro' ? 'Pomodoro' : 'Cronômetro livre'}</h1>
        <p class="sub">${t.modo === 'pomodoro' ? `Foco ${c.foco} min · pausa ${c.pausaCurta} min · pausa longa ${c.pausaLonga} min a cada ${c.ciclosAteLonga} ciclos` : 'Conte o tempo livremente e registre ao parar.'}</p></div>
      <div class="acoes"><button class="btn secundario" data-manual>+ Registrar manual</button>
        <button class="btn secundario" data-config title="Alterar tempos nas Configurações">⚙ Tempos</button></div>
    </div>
    <section class="cartao pomo">
      <div class="segmentado" role="group" aria-label="Modo">
        <button data-modo="pomodoro" class="${t.modo === 'pomodoro' ? 'ativo' : ''}">Pomodoro</button>
        <button data-modo="livre" class="${t.modo === 'livre' ? 'ativo' : ''}">Cronômetro livre</button>
      </div>
      <label class="campo" style="min-width:260px"><span>Matéria</span>
        <select data-materia ${ativo ? 'disabled' : ''}>${opcoesMaterias().map((o) => `<option value="${esc(o.valor)}" ${o.valor === mat ? 'selected' : ''}>${esc(o.texto)}</option>`).join('')}</select></label>
      <div class="pomo-anel">
        ${anel(frac, { cor: corAnel })}
        <div class="tempo"><strong data-tempo>${txt}</strong><span>${t.modo === 'pomodoro' ? NOMES_FASE[t.fase] : t.rodando ? 'Contando…' : ativo ? 'Pausado' : 'Pronto'}</span></div>
      </div>
      ${t.modo === 'pomodoro' ? `<div class="ciclos" aria-label="Ciclos até a pausa longa">${Array.from({ length: c.ciclosAteLonga }, (_, i) => `<span class="${i < t.ciclo ? 'feito' : ''}"></span>`).join('')}</div>` : ''}
      <div class="acoes">
        ${t.rodando ? '<button class="btn secundario" data-pausar>⏸ Pausar</button>' : `<button class="btn primario" data-iniciar>▶ ${ativo || t.restanteMs ? 'Continuar' : 'Iniciar'}</button>`}
        ${t.modo === 'pomodoro' ? '<button class="btn secundario" data-pular title="Pular para a próxima fase">⏭ Pular</button>' : ''}
        ${ativo ? `<button class="btn perigo" data-parar>⏹ ${t.modo === 'livre' ? 'Parar e registrar' : 'Parar'}</button>` : ''}
      </div>
      <p class="sub" style="color:var(--texto-2)">Hoje em ${esc(mat ? nomeMateria(mat) : 'todas as matérias')}: <strong>${formatarMin(hojeMat)}</strong></p>
    </section>`;

  el.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => mudarModo(b.dataset.modo)));
  el.querySelector('[data-materia]').addEventListener('change', (e) => { t.materiaId = e.target.value; render(el); });
  el.querySelector('[data-iniciar]')?.addEventListener('click', iniciar);
  el.querySelector('[data-pausar]')?.addEventListener('click', pausar);
  el.querySelector('[data-pular]')?.addEventListener('click', () => {
    if (t.fase === 'foco') { parar(); t.fase = 'pausaCurta'; atualizarTela(true); } else terminarFase(false);
  });
  el.querySelector('[data-parar]')?.addEventListener('click', parar);
  el.querySelector('[data-manual]').addEventListener('click', registrarManual);
  el.querySelector('[data-config]').addEventListener('click', () => navegar('configuracoes'));
}
