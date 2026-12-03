import { estado } from '../estado.js';
import { esc, barra } from '../util.js';
import { barrasEmpilhadas } from '../componentes/grafico.js';
import { hojeStr, somarDias, inicioMes, inicioSemana, formatarMin, formatarData, deStr, diasEntre } from '../../logica/datas.js';
import { minutosPorDia, minutosPorMateria, minutosNoPeriodo, sequenciaAtual, recordeSequencia, diasComEstudo } from '../../logica/estatisticas.js';
import { revisoesPendentes } from '../../logica/revisoes.js';

let periodo = '7';
const SIGLAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export function render(el) {
  const d = estado.dados;
  const hoje = hojeStr();
  const de = periodo === 'mes' ? inicioMes(hoje) : somarDias(hoje, -(Number(periodo) - 1));
  const ate = hoje;
  const nDias = diasEntre(de, ate) + 1;
  const porDia = minutosPorDia(d.sessoes, de, ate);
  const materias = new Map(d.materias.map((m) => [m.id, m]));
  const dias = Array.from({ length: nDias }, (_, i) => {
    const dia = somarDias(de, i);
    const mapa = porDia.get(dia) || new Map();
    return {
      rotulo: nDias <= 7 ? SIGLAS[deStr(dia).getDay()] : dia.slice(8),
      titulo: formatarData(dia),
      segmentos: [...mapa.entries()].map(([id, minutos]) => ({ minutos, cor: materias.get(id)?.cor || '#94a3b8', nome: materias.get(id)?.nome || 'Sem matéria' })),
    };
  });
  const total = minutosNoPeriodo(d.sessoes, de, ate);
  const diasEstudo = [...diasComEstudo(d.sessoes)].filter((x) => x >= de && x <= ate).length;
  const porMat = minutosPorMateria(d.sessoes, de, ate, d.materias).filter((m) => m.minutos > 0 || m.materiaId).sort((a, b) => b.minutos - a.minutos);
  const sem = inicioSemana(hoje);
  const comMeta = d.materias.filter((m) => m.metaSemanalMin > 0);

  el.innerHTML = `
    <div class="cabecalho">
      <div><h1>Progresso</h1><p class="sub">${formatarData(de)} a ${formatarData(ate)}</p></div>
      <div class="segmentado" role="group" aria-label="Período">
        ${[['7', '7 dias'], ['30', '30 dias'], ['mes', 'Este mês']].map(([v, t]) => `<button data-periodo="${v}" class="${periodo === v ? 'ativo' : ''}">${t}</button>`).join('')}
      </div>
    </div>
    <div class="stats">
      <div class="stat"><div class="rotulo">Total no período</div><div class="valor">${formatarMin(total)}</div></div>
      <div class="stat"><div class="rotulo">Média por dia</div><div class="valor">${formatarMin(Math.round(total / nDias))}</div></div>
      <div class="stat"><div class="rotulo">Dias com estudo</div><div class="valor">${diasEstudo}/${nDias}</div></div>
      <div class="stat"><div class="rotulo">Sequência atual · recorde</div><div class="valor">🔥 ${sequenciaAtual(d.sessoes, hoje)} · ${recordeSequencia(d.sessoes)}</div></div>
      <div class="stat"><div class="rotulo">Revisões pendentes</div><div class="valor">${revisoesPendentes(d.revisoes, hoje).length}</div></div>
    </div>
    <section class="cartao">
      <h3>Horas por dia</h3>
      ${barrasEmpilhadas({ dias, linhaMeta: d.config.metaDiariaMin })}
      <div class="legenda">${porMat.filter((m) => m.minutos > 0).map((m) => `<span class="chip" style="--c:${esc(m.cor)}">${esc(m.nome)}</span>`).join('')}</div>
    </section>
    <div class="colunas" style="margin-top:16px">
      <section class="cartao">
        <h3>Por matéria no período</h3>
        ${porMat.length ? `<table><thead><tr><th>Matéria</th><th class="num">Tempo</th><th class="num">%</th></tr></thead><tbody>
          ${porMat.map((m) => `<tr><td><span class="cor-amostra" style="--c:${esc(m.cor)}"></span> ${esc(m.nome)}</td><td class="num">${formatarMin(m.minutos)}</td><td class="num">${total ? Math.round((m.minutos / total) * 100) : 0}%</td></tr>`).join('')}
        </tbody></table>` : '<p class="sub">Nenhuma matéria cadastrada.</p>'}
      </section>
      <section class="cartao">
        <h3>Metas semanais por matéria (esta semana)</h3>
        ${comMeta.length ? `<ul class="lista">${comMeta.map((m) => {
          const feito = minutosNoPeriodo(d.sessoes, sem, somarDias(sem, 6), m.id);
          return `<li class="item" style="flex-direction:column;align-items:stretch;gap:6px">
            <div style="display:flex;justify-content:space-between"><span>${feito >= m.metaSemanalMin ? '✅ ' : ''}${esc(m.nome)}</span><span class="meta-info">${formatarMin(feito)} / ${formatarMin(m.metaSemanalMin)}</span></div>
            ${barra((feito / m.metaSemanalMin) * 100, m.cor)}</li>`;
        }).join('')}</ul>` : '<p class="sub" style="color:var(--texto-2)">Defina uma meta semanal de horas ao editar uma matéria.</p>'}
      </section>
    </div>`;

  el.querySelectorAll('[data-periodo]').forEach((b) => b.addEventListener('click', () => { periodo = b.dataset.periodo; render(el); }));
}
