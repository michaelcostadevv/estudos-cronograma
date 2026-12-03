import { estado, alterar } from '../estado.js';
import { abrirModal, confirmar } from '../componentes/modal.js';
import { esc, uid, chip, vazio, opcoesMaterias, lerListaDias } from '../util.js';
import { hojeStr, formatarData } from '../../logica/datas.js';
import { gerarRevisoes, revisoesPendentes, removerPendentesDaTarefa } from '../../logica/revisoes.js';

const filtro = { materia: '', status: 'pendentes' };
const PRIORIDADES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

export function concluirTarefa(id, concluir) {
  alterar((d) => {
    const t = d.tarefas.find((x) => x.id === id);
    if (!t) return;
    if (concluir) {
      t.concluidaEm = new Date().toISOString();
      d.revisoes.push(...gerarRevisoes(t, hojeStr(), d.config.revisoesDias));
    } else {
      t.concluidaEm = null;
      d.revisoes = removerPendentesDaTarefa(d.revisoes, t.id);
    }
  });
}

function editarTarefa(t) {
  const nova = !t;
  const padrao = estado.dados.config.revisoesDias;
  const modo = !t || t.revisoesDias === null ? 'padrao' : t.revisoesDias.length ? 'personalizado' : 'nenhuma';
  abrirModal({
    titulo: nova ? 'Nova tarefa' : 'Editar tarefa',
    campos: [
      { nome: 'titulo', rotulo: 'O que estudar', valor: t?.titulo, obrigatorio: true, placeholder: 'Ex.: Funções do 2º grau — lista 3' },
      { nome: 'materiaId', rotulo: 'Matéria', tipo: 'select', opcoes: opcoesMaterias(), valor: t?.materiaId ?? (filtro.materia || '') },
      { nome: 'entrega', rotulo: 'Prazo', tipo: 'date', valor: t?.entrega, dica: 'Opcional' },
      { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'select', valor: t?.prioridade ?? '',
        opcoes: [{ valor: '', texto: 'Nenhuma' }, ...Object.entries(PRIORIDADES).map(([valor, texto]) => ({ valor, texto }))] },
      { nome: 'revModo', rotulo: 'Revisões ao concluir', tipo: 'select', valor: modo,
        opcoes: [
          { valor: 'padrao', texto: padrao.length ? `Padrão (${padrao.join(', ')} dias depois)` : 'Padrão (desligado)' },
          { valor: 'personalizado', texto: 'Personalizar intervalos' },
          { valor: 'nenhuma', texto: 'Sem revisão' },
        ] },
      { nome: 'revDias', rotulo: 'Dias após concluir', valor: t?.revisoesDias?.join(', ') || '', placeholder: 'Ex.: 1, 3, 7, 15',
        mostrarSe: (v) => v.revModo === 'personalizado' },
      { nome: 'notas', rotulo: 'Notas', tipo: 'textarea', valor: t?.notas },
    ],
    acoes: nova ? [] : [{
      texto: 'Excluir', perigo: true,
      aoClicar: () => alterar((d) => {
        d.tarefas = d.tarefas.filter((x) => x.id !== t.id);
        d.revisoes = d.revisoes.filter((r) => r.tarefaId !== t.id || r.feitaEm);
      }),
    }],
    aoSalvar: (v) => {
      const titulo = v.titulo.trim();
      if (!titulo) return 'Escreva o que estudar.';
      let revisoesDias = null;
      if (v.revModo === 'nenhuma') revisoesDias = [];
      if (v.revModo === 'personalizado') {
        revisoesDias = lerListaDias(v.revDias);
        if (!revisoesDias || !revisoesDias.length) return 'Informe os dias de revisão como números separados por vírgula (ex.: 1, 7, 30).';
      }
      const campos = { titulo, materiaId: v.materiaId || null, entrega: v.entrega || null, prioridade: v.prioridade || null, notas: v.notas.trim(), revisoesDias };
      alterar((d) => {
        if (nova) {
          const min = Math.min(0, ...d.tarefas.map((x) => x.ordem ?? 0));
          d.tarefas.push({ id: uid(), concluidaEm: null, ordem: min - 1, ...campos });
        } else Object.assign(d.tarefas.find((x) => x.id === t.id), campos);
      });
    },
  });
}

// Nas notas, cada linha com um link (http/https) vira um material clicável.
// Ex.: "📖 Documentação oficial — https://..." → botão "📖 Documentação oficial".
const RE_URL = /https?:\/\/[^\s<>"']+/i;

function linksDasNotas(notas) {
  return (notas || '').split('\n').map((linha) => {
    const m = linha.match(RE_URL);
    if (!m) return null;
    const rotulo = linha.replace(m[0], '').replace(/[\s—:-]+$/, '').trim();
    return { url: m[0], rotulo: rotulo || m[0].replace(/^https?:\/\/(www\.)?/, '').slice(0, 40) };
  }).filter(Boolean);
}

function textoNotas(notas) {
  return (notas || '').split('\n').filter((l) => l.trim() && !RE_URL.test(l)).join(' ');
}

function linksHtml(notas) {
  const links = linksDasNotas(notas);
  if (!links.length) return '';
  return `<div class="materiais">${links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" title="${esc(l.url)}">${esc(l.rotulo)}</a>`).join('')}</div>`;
}

export function render(el) {
  const d = estado.dados;
  const hoje = hojeStr();
  const revs = revisoesPendentes(d.revisoes, hoje);
  const proximas = d.revisoes.filter((r) => !r.feitaEm && r.data > hoje).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 5);
  const porId = new Map(d.tarefas.map((t) => [t.id, t]));
  let lista = d.tarefas
    .filter((t) => !filtro.materia || (filtro.materia === 'nenhuma' ? !t.materiaId : t.materiaId === filtro.materia))
    .filter((t) => filtro.status === 'todas' || (filtro.status === 'pendentes' ? !t.concluidaEm : t.concluidaEm));
  lista = filtro.status === 'concluidas'
    ? lista.sort((a, b) => b.concluidaEm.localeCompare(a.concluidaEm))
    : lista.sort((a, b) => (!!a.concluidaEm - !!b.concluidaEm) || (a.ordem ?? 0) - (b.ordem ?? 0));
  const podeArrastar = filtro.status === 'pendentes';

  el.innerHTML = `
    <div class="cabecalho">
      <div><h1>Tarefas</h1><p class="sub">${d.tarefas.filter((t) => !t.concluidaEm).length} pendente(s) · ao concluir, as revisões são agendadas automaticamente.</p></div>
      <button class="btn primario" data-nova>+ Nova tarefa</button>
    </div>
    ${revs.length ? `<section class="cartao" style="margin-bottom:16px"><h3>Revisões pendentes (${revs.length})</h3><ul class="lista">${revs.map((r) => {
      const t = porId.get(r.tarefaId);
      return `<li class="item"><input type="checkbox" data-revisao="${r.id}" aria-label="Marcar revisão como feita">
        <div class="titulo">🔁 ${esc(t?.titulo || 'Tarefa removida')}<div class="meta-info ${r.data < hoje ? 'atrasada' : ''}">${r.data < hoje ? 'Atrasada desde ' : 'Hoje · '}${formatarData(r.data)}</div></div>${t ? chip(t.materiaId) : ''}</li>`;
    }).join('')}</ul></section>` : ''}
    <div class="filtros">
      <select data-filtro="materia" aria-label="Filtrar por matéria">
        <option value="">Todas as matérias</option>
        ${d.materias.map((m) => `<option value="${m.id}" ${filtro.materia === m.id ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}
        <option value="nenhuma" ${filtro.materia === 'nenhuma' ? 'selected' : ''}>Sem matéria</option>
      </select>
      <div class="segmentado" role="group" aria-label="Status">
        ${[['pendentes', 'Pendentes'], ['concluidas', 'Concluídas'], ['todas', 'Todas']].map(([v, t]) => `<button data-status="${v}" class="${filtro.status === v ? 'ativo' : ''}">${t}</button>`).join('')}
      </div>
    </div>
    <section class="cartao">
      ${lista.length ? `<ul class="lista" id="lista-tarefas">${lista.map((t) => `
        <li class="item ${t.concluidaEm ? 'feito' : ''}" data-id="${t.id}" ${podeArrastar ? 'draggable="true"' : ''}>
          <input type="checkbox" data-concluir="${t.id}" ${t.concluidaEm ? 'checked' : ''} aria-label="Concluir">
          <div class="titulo" data-editar="${t.id}" style="cursor:pointer">${esc(t.titulo)}
            <div class="meta-info">${[
              t.entrega ? `<span class="${!t.concluidaEm && t.entrega < hoje ? 'atrasada' : ''}">📅 ${formatarData(t.entrega)}</span>` : '',
              t.concluidaEm ? `concluída em ${formatarData(t.concluidaEm.slice(0, 10))}` : '',
              textoNotas(t.notas) ? esc(textoNotas(t.notas).slice(0, 80)) : '',
            ].filter(Boolean).join(' · ')}</div>${linksHtml(t.notas)}</div>
          ${t.prioridade ? `<span class="etiqueta ${t.prioridade}">${PRIORIDADES[t.prioridade]}</span>` : ''}
          ${t.materiaId ? chip(t.materiaId) : ''}
          <button class="icone-btn" data-editar="${t.id}" aria-label="Editar">✎</button>
        </li>`).join('')}</ul>` : vazio(filtro.status === 'concluidas' ? 'Nenhuma tarefa concluída ainda.' : 'Nenhuma tarefa por aqui.', '<button class="btn secundario pequeno" data-nova>+ Adicionar tarefa</button>')}
      ${podeArrastar && lista.length > 1 ? '<p class="meta-info" style="margin-top:10px;color:var(--texto-2)">Arraste as tarefas para reordenar.</p>' : ''}
    </section>
    ${proximas.length ? `<section class="cartao"><h3>Próximas revisões</h3><ul class="lista">${proximas.map((r) => `<li class="item"><div class="titulo">${esc(porId.get(r.tarefaId)?.titulo || '')}</div><span class="meta-info">${formatarData(r.data)}</span></li>`).join('')}</ul></section>` : ''}
    ${filtro.status === 'concluidas' && lista.length ? '<div style="margin-top:12px"><button class="btn perigo pequeno" data-limpar>Excluir concluídas da lista</button></div>' : ''}`;

  el.querySelectorAll('[data-nova]').forEach((b) => b.addEventListener('click', () => editarTarefa()));
  el.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', (e) => {
    if (e.target.closest('.materiais a')) return; // clicar num material abre o link, não a edição
    editarTarefa(porId.get(b.dataset.editar));
  }));
  el.querySelectorAll('[data-concluir]').forEach((c) => c.addEventListener('change', () => concluirTarefa(c.dataset.concluir, c.checked)));
  el.querySelectorAll('[data-revisao]').forEach((c) => c.addEventListener('change', () => {
    alterar((d) => { d.revisoes.find((r) => r.id === c.dataset.revisao).feitaEm = new Date().toISOString(); });
  }));
  el.querySelector('[data-filtro="materia"]').addEventListener('change', (e) => { filtro.materia = e.target.value; render(el); });
  el.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => { filtro.status = b.dataset.status; render(el); }));
  el.querySelector('[data-limpar]')?.addEventListener('click', async () => {
    if (!await confirmar('Excluir as tarefas concluídas mostradas? As revisões já feitas continuam contando para metas e conquistas.', { textoOk: 'Excluir', perigo: true })) return;
    const ids = new Set(lista.map((t) => t.id));
    alterar((d) => {
      d.tarefas = d.tarefas.filter((t) => !ids.has(t.id));
      d.revisoes = d.revisoes.filter((r) => !ids.has(r.tarefaId) || r.feitaEm);
    });
  });

  if (podeArrastar) ativarArrastar(el.querySelector('#lista-tarefas'));
}

function ativarArrastar(ul) {
  if (!ul) return;
  let arrastado = null;
  ul.addEventListener('dragstart', (e) => {
    arrastado = e.target.closest('[data-id]');
    arrastado?.classList.add('arrastando');
    e.dataTransfer.effectAllowed = 'move';
  });
  ul.addEventListener('dragover', (e) => {
    e.preventDefault();
    const alvo = e.target.closest('[data-id]');
    if (!alvo || alvo === arrastado) return;
    const r = alvo.getBoundingClientRect();
    alvo.parentNode.insertBefore(arrastado, e.clientY > r.top + r.height / 2 ? alvo.nextSibling : alvo);
  });
  ul.addEventListener('dragend', () => {
    arrastado?.classList.remove('arrastando');
    const ordem = [...ul.querySelectorAll('[data-id]')].map((li) => li.dataset.id);
    alterar((d) => ordem.forEach((id, i) => { const t = d.tarefas.find((x) => x.id === id); if (t) t.ordem = i; }));
  });
}
