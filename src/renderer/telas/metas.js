import { estado, alterar } from '../estado.js';
import { abrirModal } from '../componentes/modal.js';
import { esc, uid, barra, vazio, opcoesMaterias, corMateria } from '../util.js';
import { hojeStr, formatarData } from '../../logica/datas.js';
import { progressoMeta, periodoAtual, TIPOS_META, PERIODOS_META } from '../../logica/metas.js';
import { descreverMeta, valorMeta } from './hoje.js';

function editarMeta(g) {
  const nova = !g;
  abrirModal({
    titulo: nova ? 'Nova meta' : 'Editar meta',
    campos: [
      { nome: 'tipo', rotulo: 'Tipo de meta', tipo: 'select', valor: g?.tipo ?? 'horas',
        opcoes: Object.entries(TIPOS_META).map(([valor, t]) => ({ valor, texto: t.nome })) },
      { nome: 'materiaId', rotulo: 'Matéria', tipo: 'select', valor: g?.materiaId ?? '',
        opcoes: [{ valor: '', texto: 'Todas (geral)' }, ...opcoesMaterias(false)], mostrarSe: (v) => v.tipo !== 'sequencia' },
      { nome: 'alvo', rotulo: 'Quanto', tipo: 'number', min: 0.5, step: 0.5, obrigatorio: true,
        valor: g ? (g.tipo === 'horas' ? g.alvo / 60 : g.alvo) : '', dica: 'Horas para metas de horas; quantidade para os outros tipos.' },
      { nome: 'periodo', rotulo: 'Período', tipo: 'select', valor: g?.periodo ?? 'semana',
        opcoes: Object.entries(PERIODOS_META).map(([valor, texto]) => ({ valor, texto })), mostrarSe: (v) => v.tipo !== 'sequencia' },
      { nome: 'dataFim', rotulo: 'Data final', tipo: 'date', valor: g?.dataFim, mostrarSe: (v) => v.tipo !== 'sequencia' && v.periodo === 'data' },
    ],
    acoes: nova ? [] : [{ texto: 'Excluir', perigo: true, aoClicar: () => alterar((d) => { d.metas = d.metas.filter((x) => x.id !== g.id); }) }],
    aoSalvar: (v) => {
      if (!v.alvo || v.alvo <= 0) return 'Informe um valor maior que zero.';
      const seq = v.tipo === 'sequencia';
      if (!seq && v.tipo !== 'horas' && !Number.isInteger(v.alvo)) return 'Use um número inteiro para esse tipo de meta.';
      if (seq && !Number.isInteger(v.alvo)) return 'Use um número inteiro de dias.';
      const periodo = seq ? 'dia' : v.periodo;
      if (periodo === 'data' && !v.dataFim) return 'Escolha a data final.';
      if (periodo === 'data' && v.dataFim < hojeStr()) return 'A data final já passou.';
      const campos = {
        tipo: v.tipo,
        materiaId: seq ? null : v.materiaId || null,
        alvo: v.tipo === 'horas' ? Math.round(v.alvo * 60) : v.alvo,
        periodo,
        dataFim: periodo === 'data' ? v.dataFim : null,
      };
      alterar((d) => {
        if (nova) d.metas.push({ id: uid(), criadaEm: new Date().toISOString(), cumpridas: [], ...campos });
        else {
          const m = d.metas.find((x) => x.id === g.id);
          if (m.periodo !== campos.periodo || m.tipo !== campos.tipo) m.cumpridas = [];
          Object.assign(m, campos);
        }
      });
    },
  });
}

function rotuloPeriodo(g, hoje) {
  if (g.tipo === 'sequencia') return 'Dias seguidos';
  const p = periodoAtual(g, hoje);
  if (g.periodo === 'data') return p ? `Até ${formatarData(g.dataFim)}` : `Encerrada em ${formatarData(g.dataFim)}`;
  return PERIODOS_META[g.periodo];
}

export function render(el) {
  const d = estado.dados;
  const hoje = hojeStr();
  const ativas = d.metas.filter((g) => periodoAtual(g, hoje));
  const encerradas = d.metas.filter((g) => !periodoAtual(g, hoje));
  const totalCumpridas = d.metas.reduce((a, g) => a + g.cumpridas.length, 0);

  const card = (g) => {
    const p = progressoMeta(g, d, hoje);
    const encerrada = !periodoAtual(g, hoje);
    return `<div class="cartao" data-editar="${g.id}" style="cursor:pointer${g.materiaId ? `;border-top:4px solid ${esc(corMateria(g.materiaId))}` : ''}">
      <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px">
        <strong>${p.cumprida ? '✅ ' : ''}${esc(descreverMeta(g))}</strong><span class="etiqueta">${rotuloPeriodo(g, hoje)}</span></div>
      ${encerrada ? `<p class="sub">${g.cumpridas.length ? '✅ Cumprida' : 'Não cumprida'}</p>` : `
        <p style="font-size:20px;font-weight:700;margin:6px 0">${valorMeta(g, p.atual)} <span style="font-size:14px;color:var(--texto-2);font-weight:400">de ${valorMeta(g, p.alvo)}</span></p>
        ${barra(p.pct, g.materiaId ? corMateria(g.materiaId) : null)}`}
      ${g.cumpridas.length && g.periodo !== 'data' ? `<p class="sub" style="margin-top:8px;color:var(--texto-2)">Cumprida ${g.cumpridas.length}× · última: ${formatarData(g.cumpridas.at(-1))}</p>` : ''}
    </div>`;
  };

  el.innerHTML = `
    <div class="cabecalho">
      <div><h1>Metas</h1><p class="sub">${ativas.length} ativa(s) · ${totalCumpridas} vez(es) cumpridas no total. O progresso é atualizado sozinho.</p></div>
      <button class="btn primario" data-nova>+ Nova meta</button>
    </div>
    ${ativas.length ? `<div class="colunas">${ativas.map(card).join('')}</div>` : vazio('Nenhuma meta ativa. Crie metas como "20h de Matemática no mês" ou "estudar 2h por dia".', '<button class="btn primario" data-nova>+ Criar meta</button>')}
    ${encerradas.length ? `<h3 style="margin:24px 0 10px">Encerradas</h3><div class="colunas">${encerradas.map(card).join('')}</div>` : ''}`;

  el.querySelectorAll('[data-nova]').forEach((b) => b.addEventListener('click', () => editarMeta()));
  el.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => editarMeta(d.metas.find((g) => g.id === b.dataset.editar))));
}
