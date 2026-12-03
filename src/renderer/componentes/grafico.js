import { esc } from '../util.js';
import { formatarMin } from '../../logica/datas.js';

// dias: [{ rotulo, titulo, segmentos: [{ cor, minutos, nome }] }]; linhaMeta: minutos | 0
export function barrasEmpilhadas({ dias, linhaMeta = 0 }) {
  const L = 760, A = 240, margemE = 44, margemB = 26, topo = 10;
  const totais = dias.map((d) => d.segmentos.reduce((a, s) => a + s.minutos, 0));
  const maxMin = Math.max(60, linhaMeta * 1.15, ...totais);
  const passoH = maxMin > 600 ? 120 : maxMin > 240 ? 60 : 30;
  const alturaUtil = A - margemB - topo;
  const y = (min) => topo + alturaUtil - (min / maxMin) * alturaUtil;
  const largura = (L - margemE) / dias.length;
  const barraL = Math.max(4, Math.min(36, largura * 0.62));
  const mostrarRotulo = (i) => dias.length <= 14 || i % Math.ceil(dias.length / 10) === 0;

  let grade = '';
  for (let m = 0; m <= maxMin; m += passoH) {
    grade += `<line x1="${margemE}" x2="${L}" y1="${y(m)}" y2="${y(m)}" class="g-linha"/>
      <text x="${margemE - 6}" y="${y(m) + 4}" class="g-eixo" text-anchor="end">${m / 60}h</text>`;
  }
  const barras = dias.map((d, i) => {
    const x = margemE + i * largura + (largura - barraL) / 2;
    let base = 0;
    const rects = d.segmentos.filter((s) => s.minutos > 0).map((s) => {
      const y1 = y(base + s.minutos), y0 = y(base);
      base += s.minutos;
      return `<rect x="${x}" y="${y1}" width="${barraL}" height="${Math.max(0, y0 - y1)}" fill="${esc(s.cor)}"><title>${esc(s.nome)}: ${formatarMin(s.minutos)}</title></rect>`;
    }).join('');
    const rot = mostrarRotulo(i) ? `<text x="${x + barraL / 2}" y="${A - 8}" class="g-eixo" text-anchor="middle">${esc(d.rotulo)}</text>` : '';
    return `<g><title>${esc(d.titulo)}: ${formatarMin(totais[i])}</title>${rects}</g>${rot}`;
  }).join('');
  const meta = linhaMeta > 0
    ? `<line x1="${margemE}" x2="${L}" y1="${y(linhaMeta)}" y2="${y(linhaMeta)}" class="g-meta"/><text x="${L}" y="${y(linhaMeta) - 5}" class="g-eixo g-meta-txt" text-anchor="end">meta ${formatarMin(linhaMeta)}</text>`
    : '';
  return `<svg class="grafico" viewBox="0 0 ${L} ${A}" role="img" aria-label="Horas estudadas por dia">${grade}${barras}${meta}</svg>`;
}

// Anel de progresso (0..1)
export function anel(frac, { tamanho = 260, espessura = 14, cor = 'var(--destaque)' } = {}) {
  const r = (tamanho - espessura) / 2;
  const c = 2 * Math.PI * r;
  return `<svg class="anel" width="${tamanho}" height="${tamanho}" viewBox="0 0 ${tamanho} ${tamanho}" aria-hidden="true">
    <circle cx="${tamanho / 2}" cy="${tamanho / 2}" r="${r}" class="anel-fundo" stroke-width="${espessura}" fill="none"/>
    <circle cx="${tamanho / 2}" cy="${tamanho / 2}" r="${r}" class="anel-valor" stroke="${cor}" stroke-width="${espessura}" fill="none"
      stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0, Math.min(1, frac)))}"
      transform="rotate(-90 ${tamanho / 2} ${tamanho / 2})"/>
  </svg>`;
}
