import { estado, alterar } from '../estado.js';
import { abrirModal } from '../componentes/modal.js';
import { esc, uid, corMateria, nomeMateria, opcoesMaterias } from '../util.js';
import { NOMES_DIAS, minutosDoDia } from '../../logica/datas.js';
import { navegar } from '../nav.js';

const PX_HORA = 52;
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

const OPCOES_AVISO = [
  { valor: '', texto: 'Usar o padrão das Configurações' },
  { valor: '-1', texto: 'Sem aviso antes' },
  ...[5, 10, 15, 30, 60].map((n) => ({ valor: String(n), texto: `${n} minutos antes` })),
];

export function editarBloco(b, padrao = {}) {
  const novo = !b;
  const dias = estado.dados.config.diasVisiveis;
  abrirModal({
    titulo: novo ? 'Novo bloco de estudo' : 'Editar bloco',
    campos: [
      { nome: 'materiaId', rotulo: 'Matéria', tipo: 'select', opcoes: opcoesMaterias(), valor: b?.materiaId ?? padrao.materiaId ?? estado.dados.materias[0]?.id },
      { nome: 'dia', rotulo: 'Dia da semana', tipo: 'select', valor: b?.dia ?? padrao.dia ?? dias[0],
        opcoes: [1, 2, 3, 4, 5, 6, 0].map((d) => ({ valor: d, texto: NOMES_DIAS[d] })) },
      { nome: 'inicio', rotulo: 'Início', tipo: 'time', valor: b?.inicio ?? padrao.inicio ?? '08:00', obrigatorio: true },
      { nome: 'fim', rotulo: 'Fim', tipo: 'time', valor: b?.fim ?? padrao.fim ?? '09:00', obrigatorio: true },
      { nome: 'nota', rotulo: 'Anotação', valor: b?.nota, placeholder: 'Opcional — ex.: capítulo 3, exercícios' },
      { nome: 'aviso', rotulo: 'Aviso antes de começar', tipo: 'select', opcoes: OPCOES_AVISO,
        valor: b?.avisoAntesMin == null ? '' : b.avisoAntesMin === 0 ? '-1' : String(b.avisoAntesMin) },
    ],
    acoes: novo ? [] : [
      { texto: 'Excluir', perigo: true, aoClicar: () => alterar((d) => { d.blocos = d.blocos.filter((x) => x.id !== b.id); }) },
      { texto: 'Duplicar', aoClicar: () => { setTimeout(() => editarBloco(null, { ...b }), 0); } },
    ],
    aoSalvar: (v) => {
      if (minutosDoDia(v.fim) <= minutosDoDia(v.inicio)) return 'O fim deve ser depois do início.';
      const dados = {
        materiaId: v.materiaId || null,
        dia: Number(v.dia),
        inicio: v.inicio,
        fim: v.fim,
        nota: v.nota.trim(),
        avisoAntesMin: v.aviso === '' ? null : v.aviso === '-1' ? 0 : Number(v.aviso),
      };
      alterar((d) => {
        if (novo) d.blocos.push({ id: uid(), ...dados });
        else Object.assign(d.blocos.find((x) => x.id === b.id), dados);
      });
    },
  });
}

function sobrepostos(blocos) {
  const ids = new Set();
  for (const a of blocos) for (const b of blocos) {
    if (a !== b && a.dia === b.dia && minutosDoDia(a.inicio) < minutosDoDia(b.fim) && minutosDoDia(b.inicio) < minutosDoDia(a.fim)) ids.add(a.id);
  }
  return ids;
}

export function render(el) {
  const { blocos, config, materias } = estado.dados;
  const ordem = [1, 2, 3, 4, 5, 6, 0].filter((d) => config.diasVisiveis.includes(d));
  const doGrade = blocos.filter((b) => ordem.includes(b.dia));
  const hIni = Math.min(7, ...doGrade.map((b) => Math.floor(minutosDoDia(b.inicio) / 60)));
  const hFim = Math.max(22, ...doGrade.map((b) => Math.ceil(minutosDoDia(b.fim) / 60)));
  const altura = (hFim - hIni) * PX_HORA;
  const y = (min) => ((min - hIni * 60) / 60) * PX_HORA;
  const sob = sobrepostos(doGrade);
  const agora = new Date();
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const totalSemana = doGrade.reduce((a, b) => a + minutosDoDia(b.fim) - minutosDoDia(b.inicio), 0);

  const linhas = Array.from({ length: hFim - hIni + 1 }, (_, i) => `<div class="grade-linha" style="top:${i * PX_HORA}px"></div>`).join('');
  el.innerHTML = `
    <div class="cabecalho">
      <div><h1>Grade semanal</h1><p class="sub">${doGrade.length} bloco(s) · ${Math.round(totalSemana / 6) / 10}h planejadas por semana. Clique num horário vazio para adicionar.</p></div>
      <div class="acoes">
        <button class="btn primario" data-novo ${materias.length ? '' : 'disabled title="Crie uma matéria primeiro"'}>+ Novo bloco</button>
      </div>
    </div>
    ${materias.length ? '' : '<p class="cartao" style="margin-bottom:16px">Dica: crie suas matérias primeiro na tela <button class="btn pequeno secundario" data-ir-materias>Matérias</button></p>'}
    ${sob.size ? '<p style="color:var(--alerta);margin-bottom:10px">⚠ Blocos com contorno tracejado estão em horários sobrepostos.</p>' : ''}
    <div class="grade-rolagem"><div class="grade" style="--dias:${ordem.length}">
      <div class="grade-cab"></div>
      ${ordem.map((d) => `<div class="grade-cab ${d === agora.getDay() ? 'hoje' : ''}">${NOMES_DIAS[d]}</div>`).join('')}
      <div class="grade-horas" style="height:${altura}px">
        ${Array.from({ length: hFim - hIni + 1 }, (_, i) => `<span class="grade-hora" style="top:${i * PX_HORA}px">${pad(hIni + i)}h</span>`).join('')}
      </div>
      ${ordem.map((d) => `
        <div class="grade-col ${d === agora.getDay() ? 'hoje' : ''}" data-dia="${d}" style="height:${altura}px">
          ${linhas}
          ${d === agora.getDay() && agoraMin >= hIni * 60 && agoraMin <= hFim * 60 ? `<div class="agora-linha" style="top:${y(agoraMin)}px"></div>` : ''}
          ${doGrade.filter((b) => b.dia === d).map((b) => {
            const t = y(minutosDoDia(b.inicio));
            const h = Math.max(22, y(minutosDoDia(b.fim)) - t - 2);
            return `<div class="bloco ${sob.has(b.id) ? 'sobreposto' : ''}" data-bloco="${b.id}" style="top:${t + 1}px;height:${h}px;--c:${esc(corMateria(b.materiaId))}" title="${esc(nomeMateria(b.materiaId))} ${b.inicio}–${b.fim}${b.nota ? '\n' + esc(b.nota) : ''}">
              <strong>${esc(nomeMateria(b.materiaId))}</strong><small>${b.inicio}–${b.fim}${b.nota ? ' · ' + esc(b.nota) : ''}</small></div>`;
          }).join('')}
        </div>`).join('')}
    </div></div>`;

  el.querySelector('[data-novo]')?.addEventListener('click', () => editarBloco());
  el.querySelector('[data-ir-materias]')?.addEventListener('click', () => navegar('materias'));
  el.querySelectorAll('.grade-col').forEach((col) => col.addEventListener('click', (e) => {
    const bl = e.target.closest('[data-bloco]');
    if (bl) return editarBloco(blocos.find((b) => b.id === bl.dataset.bloco));
    if (!materias.length) return;
    const r = col.getBoundingClientRect();
    const min = Math.floor(((e.clientY - r.top) / PX_HORA) * 2) * 30 + hIni * 60;
    editarBloco(null, { dia: Number(col.dataset.dia), inicio: hhmm(min), fim: hhmm(Math.min(min + 60, 23 * 60 + 59)) });
  }));
}
