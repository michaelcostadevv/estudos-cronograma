import { estado, iniciar, aoMudar, alterar } from './estado.js';
import { hojeStr } from '../logica/datas.js';
import { definirNavegar } from './nav.js';
import * as hoje from './telas/hoje.js';
import * as grade from './telas/grade.js';
import * as tarefas from './telas/tarefas.js';
import * as pomodoro from './telas/pomodoro.js';
import * as metas from './telas/metas.js';
import * as conquistas from './telas/conquistas.js';
import * as progresso from './telas/progresso.js';
import * as materias from './telas/materias.js';
import * as configuracoes from './telas/configuracoes.js';
import { iniciarSync } from './sync.js';

export const TELAS = [
  { id: 'hoje', nome: 'Hoje', icone: '☀️', modulo: hoje },
  { id: 'grade', nome: 'Grade semanal', icone: '🗓️', modulo: grade },
  { id: 'tarefas', nome: 'Tarefas', icone: '✅', modulo: tarefas },
  { id: 'pomodoro', nome: 'Pomodoro', icone: '⏱️', modulo: pomodoro },
  { id: 'metas', nome: 'Metas', icone: '🎯', modulo: metas },
  { id: 'conquistas', nome: 'Conquistas', icone: '🏆', modulo: conquistas },
  { id: 'progresso', nome: 'Progresso', icone: '📈', modulo: progresso },
  { id: 'materias', nome: 'Matérias', icone: '📚', modulo: materias },
  { id: 'configuracoes', nome: 'Configurações', icone: '⚙️', modulo: configuracoes },
];

let atual = null;
const conteudo = document.getElementById('conteudo');
const menu = document.getElementById('menu');
const midia = window.matchMedia('(prefers-color-scheme: dark)');

export function navegar(id, params) {
  const tela = TELAS.find((t) => t.id === id) || TELAS[0];
  atual = tela;
  tela.modulo.aoEntrar?.(params);
  renderMenu();
  renderTela();
  conteudo.scrollTop = 0;
}

function telasVisiveis() {
  const ocultas = estado.dados.config.telasOcultas;
  return TELAS.filter((t) => t.id === 'configuracoes' || !ocultas.includes(t.id));
}

function renderMenu() {
  menu.innerHTML = telasVisiveis().map((t) => `
    <li><button class="menu-item ${atual?.id === t.id ? 'ativo' : ''}" data-tela="${t.id}" ${atual?.id === t.id ? 'aria-current="page"' : ''}>
      <span class="menu-icone" aria-hidden="true">${t.icone}</span><span>${t.nome}</span></button></li>`).join('');
}

function renderTela() {
  if (!atual) return;
  atual.modulo.render(conteudo);
}

export function aplicarTema() {
  const c = estado.dados.config;
  const escuro = c.tema === 'escuro' || (c.tema === 'sistema' && midia.matches);
  document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
  document.documentElement.style.setProperty('--destaque', c.corDestaque);
}

menu.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tela]');
  if (b) navegar(b.dataset.tela);
});

document.getElementById('alternar-tema').addEventListener('click', () => {
  alterar((d) => { d.config.tema = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'; });
});

midia.addEventListener('change', aplicarTema);

definirNavegar(navegar);
await iniciar();
aplicarTema();
aoMudar(() => { aplicarTema(); renderMenu(); renderTela(); });
iniciarSync();

window.api.aoAbrirPomodoro((materiaId) => navegar('pomodoro', { materiaId }));

// Re-renderiza na virada do dia para "Hoje", metas e grade usarem a data nova.
let diaAtual = hojeStr();
setInterval(() => {
  if (hojeStr() !== diaAtual) {
    diaAtual = hojeStr();
    alterar(() => {});
  }
}, 60_000);

const inicial = estado.dados.config.telaInicial;
navegar(telasVisiveis().some((t) => t.id === inicial) ? inicial : telasVisiveis()[0].id);
