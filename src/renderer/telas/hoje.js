import { estado, alterar } from '../estado.js';
import { esc, chip, barra, vazio, corMateria, nomeMateria } from '../util.js';
import { hojeStr, formatarMin, formatarData, NOMES_DIAS, minutosDoDia } from '../../logica/datas.js';
import { minutosNoPeriodo, sequenciaAtual } from '../../logica/estatisticas.js';
import { revisoesPendentes } from '../../logica/revisoes.js';
import { progressoMeta, metaAtiva, TIPOS_META } from '../../logica/metas.js';
import { navegar } from '../nav.js';
import { CONQUISTAS } from '../../logica/conquistas.js';

export function descreverMeta(g) {
  const tipo = TIPOS_META[g.tipo].nome;
  const mat = g.materiaId ? ` · ${nomeMateria(g.materiaId)}` : '';
  return `${tipo}${mat}`;
}

export function valorMeta(g, v) {
  if (g.tipo === 'horas') return formatarMin(v);
  return `${v} ${TIPOS_META[g.tipo].unidade}`;
}

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export function render(el) {
  const d = estado.dados;
  const hoje = hojeStr();
  const agora = new Date();
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const estudadoHoje = minutosNoPeriodo(d.sessoes, hoje, hoje);
  const seq = sequenciaAtual(d.sessoes, hoje);
  const blocos = d.blocos.filter((b) => b.dia === agora.getDay()).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const revs = revisoesPendentes(d.revisoes, hoje);
  const tarefasById = new Map(d.tarefas.map((t) => [t.id, t]));
  const tarefasHoje = d.tarefas.filter((t) => !t.concluidaEm && t.entrega && t.entrega <= hoje).sort((a, b) => a.entrega.localeCompare(b.entrega));
  const metas = d.metas.filter((g) => metaAtiva(g, hoje));
  const nConq = Object.keys(d.conquistas).length;
  const meta = d.config.metaDiariaMin;

  el.innerHTML = `
    <div class="cabecalho">
      <div><h1>${saudacao()}!</h1><p class="sub">${NOMES_DIAS[agora.getDay()]}, ${formatarData(hoje)}</p></div>
      <button class="btn primario" data-estudar>▶ Estudar agora</button>
    </div>
    <div class="stats">
      <div class="stat"><div class="rotulo">Estudado hoje</div><div class="valor">${formatarMin(estudadoHoje)}</div>
        ${meta ? `<div style="margin-top:8px">${barra((estudadoHoje / meta) * 100)}</div><div class="rotulo" style="margin-top:4px">meta: ${formatarMin(meta)}</div>` : ''}</div>
      <div class="stat"><div class="rotulo">Sequência</div><div class="valor">🔥 ${seq} dia${seq === 1 ? '' : 's'}</div></div>
      <div class="stat"><div class="rotulo">Revisões pendentes</div><div class="valor">${revs.length}</div></div>
      ${d.config.conquistas.ativas ? `<div class="stat" data-ir="conquistas" style="cursor:pointer"><div class="rotulo">Conquistas</div><div class="valor">🏆 ${nConq}/${CONQUISTAS.length}</div></div>` : ''}
    </div>
    <div class="colunas">
      <section class="cartao">
        <h3>Blocos de hoje</h3>
        ${blocos.length ? `<ul class="lista">${blocos.map((b) => {
          const passou = minutosDoDia(b.fim) <= agoraMin;
          const agoraBloco = minutosDoDia(b.inicio) <= agoraMin && !passou;
          return `<li class="item ${passou ? 'feito' : ''}" style="--c:${esc(corMateria(b.materiaId))}">
            <span class="faixa"></span>
            <div class="titulo"><strong>${esc(nomeMateria(b.materiaId))}</strong>${agoraBloco ? ' <span class="etiqueta alta">agora</span>' : ''}
              <div class="meta-info">${b.inicio} – ${b.fim}${b.nota ? ' · ' + esc(b.nota) : ''}</div></div>
            ${passou ? '' : `<button class="btn pequeno ${agoraBloco ? 'primario' : 'secundario'}" data-estudar-materia="${b.materiaId ?? ''}">▶ Estudar</button>`}
          </li>`;
        }).join('')}</ul>` : vazio('Nada na grade para hoje.', '<button class="btn secundario pequeno" data-ir="grade">Abrir grade</button>')}
      </section>
      <section class="cartao">
        <h3>Revisões</h3>
        ${revs.length ? `<ul class="lista">${revs.map((r) => {
          const t = tarefasById.get(r.tarefaId);
          return `<li class="item"><input type="checkbox" data-revisao="${r.id}" aria-label="Marcar revisão como feita">
            <div class="titulo">${esc(t?.titulo || 'Tarefa removida')}<div class="meta-info ${r.data < hoje ? 'atrasada' : ''}">${r.data < hoje ? 'Atrasada desde ' + formatarData(r.data) : 'Para hoje'}</div></div>
            ${t ? chip(t.materiaId) : ''}</li>`;
        }).join('')}</ul>` : vazio('Nenhuma revisão para hoje. 🎉')}
        <h3 style="margin-top:18px">Tarefas com prazo</h3>
        ${tarefasHoje.length ? `<ul class="lista">${tarefasHoje.map((t) => `
          <li class="item"><input type="checkbox" data-tarefa="${t.id}" aria-label="Concluir tarefa">
            <div class="titulo">${esc(t.titulo)}<div class="meta-info ${t.entrega < hoje ? 'atrasada' : ''}">${t.entrega < hoje ? 'Atrasada · ' : 'Hoje · '}${formatarData(t.entrega)}</div></div>
            ${t.materiaId ? chip(t.materiaId) : ''}</li>`).join('')}</ul>` : vazio('Nenhuma tarefa vencendo hoje.')}
      </section>
      <section class="cartao">
        <h3>Metas ativas</h3>
        ${metas.length ? `<ul class="lista">${metas.map((g) => {
          const p = progressoMeta(g, d, hoje);
          return `<li class="item" style="flex-direction:column;align-items:stretch;gap:6px">
            <div style="display:flex;justify-content:space-between;gap:8px"><span>${p.cumprida ? '✅ ' : ''}${esc(descreverMeta(g))}</span>
            <span class="meta-info">${valorMeta(g, p.atual)} / ${valorMeta(g, p.alvo)}</span></div>
            ${barra(p.pct, g.materiaId ? corMateria(g.materiaId) : null)}</li>`;
        }).join('')}</ul>` : vazio('Nenhuma meta ativa.', '<button class="btn secundario pequeno" data-ir="metas">Criar meta</button>')}
      </section>
    </div>`;

  el.querySelector('[data-estudar]').addEventListener('click', () => navegar('pomodoro'));
  el.querySelectorAll('[data-estudar-materia]').forEach((b) => b.addEventListener('click', () => navegar('pomodoro', { materiaId: b.dataset.estudarMateria || null })));
  el.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => navegar(b.dataset.ir)));
  el.querySelectorAll('[data-revisao]').forEach((c) => c.addEventListener('change', () => {
    alterar((d) => { d.revisoes.find((r) => r.id === c.dataset.revisao).feitaEm = new Date().toISOString(); });
  }));
  el.querySelectorAll('[data-tarefa]').forEach((c) => c.addEventListener('change', async () => {
    const { concluirTarefa } = await import('./tarefas.js');
    concluirTarefa(c.dataset.tarefa, true);
  }));
}
