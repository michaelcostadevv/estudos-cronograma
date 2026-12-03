import { dataDeIso, somarDias } from './datas.js';

const validas = (sessoes) => sessoes.filter((s) => s.minutos > 0);

export function minutosPorDia(sessoes, de, ate) {
  const mapa = new Map();
  for (const s of validas(sessoes)) {
    const dia = dataDeIso(s.inicio);
    if (dia < de || dia > ate) continue;
    if (!mapa.has(dia)) mapa.set(dia, new Map());
    const m = mapa.get(dia);
    const chave = s.materiaId ?? null;
    m.set(chave, (m.get(chave) || 0) + s.minutos);
  }
  return mapa;
}

export function minutosNoPeriodo(sessoes, de, ate, materiaId) {
  let total = 0;
  for (const s of validas(sessoes)) {
    const dia = dataDeIso(s.inicio);
    if (dia < de || dia > ate) continue;
    if (materiaId && s.materiaId !== materiaId) continue;
    total += s.minutos;
  }
  return total;
}

export function diasComEstudo(sessoes) {
  return new Set(validas(sessoes).map((s) => dataDeIso(s.inicio)));
}

export function sequenciaAtual(sessoes, hoje) {
  const dias = diasComEstudo(sessoes);
  let dia = dias.has(hoje) ? hoje : somarDias(hoje, -1);
  let n = 0;
  while (dias.has(dia)) {
    n++;
    dia = somarDias(dia, -1);
  }
  return n;
}

export function recordeSequencia(sessoes) {
  const dias = [...diasComEstudo(sessoes)].sort();
  let melhor = 0;
  let atual = 0;
  let anterior = null;
  for (const d of dias) {
    atual = anterior && somarDias(anterior, 1) === d ? atual + 1 : 1;
    melhor = Math.max(melhor, atual);
    anterior = d;
  }
  return melhor;
}

export function minutosPorMateria(sessoes, de, ate, materias) {
  const ids = new Set(materias.map((m) => m.id));
  const soma = new Map();
  for (const s of validas(sessoes)) {
    const dia = dataDeIso(s.inicio);
    if (dia < de || dia > ate) continue;
    const chave = ids.has(s.materiaId) ? s.materiaId : null;
    soma.set(chave, (soma.get(chave) || 0) + s.minutos);
  }
  const lista = materias.map((m) => ({ materiaId: m.id, nome: m.nome, cor: m.cor, minutos: soma.get(m.id) || 0 }));
  if (soma.has(null)) lista.push({ materiaId: null, nome: 'Sem matéria', cor: '#94a3b8', minutos: soma.get(null) });
  return lista;
}
