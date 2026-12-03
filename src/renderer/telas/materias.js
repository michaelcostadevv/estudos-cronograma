import { estado, alterar } from '../estado.js';
import { abrirModal, escolher } from '../componentes/modal.js';
import { esc, uid, vazio } from '../util.js';
import { formatarMin, inicioSemana, somarDias, hojeStr } from '../../logica/datas.js';
import { minutosNoPeriodo } from '../../logica/estatisticas.js';

const CORES = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#ef4444', '#8b5cf6', '#84cc16', '#f97316', '#14b8a6'];

export function editarMateria(m) {
  const nova = !m;
  const usadas = new Set(estado.dados.materias.map((x) => x.cor));
  abrirModal({
    titulo: nova ? 'Nova matéria' : 'Editar matéria',
    campos: [
      { nome: 'nome', rotulo: 'Nome', valor: m?.nome, obrigatorio: true, placeholder: 'Ex.: Matemática' },
      { nome: 'cor', rotulo: 'Cor', tipo: 'color', valor: m?.cor || CORES.find((c) => !usadas.has(c)) || CORES[0] },
      { nome: 'metaHoras', rotulo: 'Meta semanal (horas)', tipo: 'number', min: 0, step: 0.5, valor: m ? m.metaSemanalMin / 60 || '' : '', dica: 'Opcional. Deixe vazio para não ter meta.' },
    ],
    aoSalvar: (v) => {
      const nome = v.nome.trim();
      if (!nome) return 'Dê um nome à matéria.';
      if (estado.dados.materias.some((x) => x.nome.toLowerCase() === nome.toLowerCase() && x.id !== m?.id)) return 'Já existe uma matéria com esse nome.';
      if (v.metaHoras !== null && v.metaHoras < 0) return 'A meta não pode ser negativa.';
      const metaSemanalMin = Math.round((v.metaHoras || 0) * 60);
      alterar((d) => {
        if (nova) d.materias.push({ id: uid(), nome, cor: v.cor, metaSemanalMin });
        else Object.assign(d.materias.find((x) => x.id === m.id), { nome, cor: v.cor, metaSemanalMin });
      });
    },
  });
}

async function excluir(m) {
  const d = estado.dados;
  const nTarefas = d.tarefas.filter((t) => t.materiaId === m.id).length;
  const nBlocos = d.blocos.filter((b) => b.materiaId === m.id).length;
  const opcoes = [];
  if (nTarefas || nBlocos) {
    opcoes.push({ valor: 'mover', texto: 'Manter como "Sem matéria"' });
    opcoes.push({ valor: 'tudo', texto: 'Excluir tudo junto', perigo: true });
  } else {
    opcoes.push({ valor: 'mover', texto: 'Excluir', perigo: true });
  }
  const msg = nTarefas || nBlocos
    ? `"${m.nome}" tem ${nTarefas} tarefa(s) e ${nBlocos} bloco(s) na grade. O que fazer com eles? (As horas já estudadas continuam no histórico.)`
    : `Excluir "${m.nome}"? As horas já estudadas continuam no histórico.`;
  const r = await escolher('Excluir matéria', msg, opcoes);
  if (!r) return;
  alterar((d) => {
    d.materias = d.materias.filter((x) => x.id !== m.id);
    if (r === 'tudo') {
      const ids = new Set(d.tarefas.filter((t) => t.materiaId === m.id).map((t) => t.id));
      d.tarefas = d.tarefas.filter((t) => !ids.has(t.id));
      d.revisoes = d.revisoes.filter((x) => !ids.has(x.tarefaId));
      d.blocos = d.blocos.filter((b) => b.materiaId !== m.id);
    } else {
      d.tarefas.forEach((t) => { if (t.materiaId === m.id) t.materiaId = null; });
      d.blocos.forEach((b) => { if (b.materiaId === m.id) b.materiaId = null; });
    }
    d.metas.forEach((g) => { if (g.materiaId === m.id) g.materiaId = null; });
  });
}

export function render(el) {
  const { materias, sessoes, tarefas, blocos } = estado.dados;
  const hoje = hojeStr();
  const sem = inicioSemana(hoje);
  el.innerHTML = `
    <div class="cabecalho">
      <div><h1>Matérias</h1><p class="sub">Crie as matérias que você estuda. As cores aparecem na grade, nas tarefas e nos gráficos.</p></div>
      <button class="btn primario" data-nova>+ Nova matéria</button>
    </div>
    ${materias.length ? `<div class="colunas">${materias.map((m) => {
      const semana = minutosNoPeriodo(sessoes, sem, somarDias(sem, 6), m.id);
      const total = minutosNoPeriodo(sessoes, '0000-01-01', '9999-12-31', m.id);
      const pend = tarefas.filter((t) => t.materiaId === m.id && !t.concluidaEm).length;
      const nb = blocos.filter((b) => b.materiaId === m.id).length;
      return `<div class="cartao" style="border-top:4px solid ${esc(m.cor)}">
        <div class="cabecalho" style="margin-bottom:10px"><h2>${esc(m.nome)}</h2>
          <div class="acoes"><button class="icone-btn" data-editar="${m.id}" aria-label="Editar">✎</button><button class="icone-btn" data-excluir="${m.id}" aria-label="Excluir">🗑</button></div></div>
        <p class="sub">Esta semana: <strong>${formatarMin(semana)}</strong>${m.metaSemanalMin ? ` de ${formatarMin(m.metaSemanalMin)}` : ''}</p>
        ${m.metaSemanalMin ? `<div style="margin:8px 0">${`<div class="barra"><div style="width:${Math.min(100, (semana / m.metaSemanalMin) * 100)}%;background:${esc(m.cor)}"></div></div>`}</div>` : ''}
        <p class="sub" style="color:var(--texto-2);margin-top:6px">Total: ${formatarMin(total)} · ${pend} tarefa(s) pendente(s) · ${nb} bloco(s) na grade</p>
      </div>`;
    }).join('')}</div>` : vazio('Nenhuma matéria ainda. Comece criando as matérias que você estuda.', '<button class="btn primario" data-nova>+ Criar primeira matéria</button>')}`;

  el.querySelectorAll('[data-nova]').forEach((b) => b.addEventListener('click', () => editarMateria()));
  el.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => editarMateria(materias.find((m) => m.id === b.dataset.editar))));
  el.querySelectorAll('[data-excluir]').forEach((b) => b.addEventListener('click', () => excluir(materias.find((m) => m.id === b.dataset.excluir))));
}
