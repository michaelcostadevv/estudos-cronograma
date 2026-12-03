import { estado } from '../estado.js';
import { esc, barra, vazio } from '../util.js';
import { CONQUISTAS, CATEGORIAS } from '../../logica/conquistas.js';
import { dataDeIso, formatarData } from '../../logica/datas.js';
import { navegar } from '../nav.js';

const fmt = (v) => (Number.isInteger(v) ? v : Math.floor(v * 10) / 10);

export function render(el) {
  const d = estado.dados;
  const total = CONQUISTAS.length;
  const feitas = CONQUISTAS.filter((c) => d.conquistas[c.id]).length;
  el.innerHTML = `
    <div class="cabecalho">
      <div><h1>Conquistas</h1><p class="sub">${feitas} de ${total} desbloqueadas — elas aparecem sozinhas conforme você estuda.</p></div>
      <div style="min-width:220px">${barra((feitas / total) * 100, '#f59e0b')}</div>
    </div>
    ${d.config.conquistas.ativas ? '' : `<div class="cartao" style="margin-bottom:16px">${vazio('As conquistas estão desligadas nas Configurações.', '<button class="btn secundario pequeno" data-config>Abrir Configurações</button>')}</div>`}
    ${CATEGORIAS.map((cat) => `
      <h3>${esc(cat)}</h3>
      <div class="conquistas">${CONQUISTAS.filter((c) => c.categoria === cat).map((c) => {
        const em = d.conquistas[c.id];
        const p = c.progresso(d);
        return `<div class="conquista ${em ? 'desbloqueada' : 'bloqueada'}">
          <span class="icone" aria-hidden="true">${c.icone}</span>
          <span class="nome">${esc(c.nome)}</span>
          <span class="desc">${esc(c.descricao)}</span>
          ${em ? `<span class="data">🏅 ${formatarData(dataDeIso(em))}</span>`
            : `${barra((Math.min(p.atual, p.alvo) / p.alvo) * 100)}<span class="data">${fmt(Math.min(p.atual, p.alvo))} / ${p.alvo}</span>`}
        </div>`;
      }).join('')}</div>`).join('')}`;
  el.querySelector('[data-config]')?.addEventListener('click', () => navegar('configuracoes'));
}
