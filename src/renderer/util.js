import { estado } from './estado.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const uid = () => crypto.randomUUID();

export const materia = (id) => estado.dados.materias.find((m) => m.id === id);
export const corMateria = (id) => materia(id)?.cor || '#94a3b8';
export const nomeMateria = (id) => materia(id)?.nome || 'Sem matéria';

export const opcoesMaterias = (incluirNenhuma = true) => [
  ...(incluirNenhuma ? [{ valor: '', texto: 'Sem matéria' }] : []),
  ...estado.dados.materias.map((m) => ({ valor: m.id, texto: m.nome })),
];

export function chip(materiaId) {
  return `<span class="chip" style="--c:${esc(corMateria(materiaId))}">${esc(nomeMateria(materiaId))}</span>`;
}

export function barra(pct, cor) {
  return `<div class="barra"><div style="width:${Math.max(0, Math.min(100, pct))}%;${cor ? `background:${esc(cor)}` : ''}"></div></div>`;
}

export function vazio(texto, botao) {
  return `<div class="vazio"><p>${esc(texto)}</p>${botao || ''}</div>`;
}

// Converte "1, 7, 30" em [1,7,30]; retorna null se inválido.
export function lerListaDias(texto) {
  const t = String(texto || '').trim();
  if (!t) return [];
  const partes = t.split(/[,;\s]+/).filter(Boolean).map(Number);
  if (partes.some((n) => !Number.isInteger(n) || n <= 0 || n > 3650)) return null;
  return [...new Set(partes)].sort((a, b) => a - b);
}
