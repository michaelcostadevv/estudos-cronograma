// Garante que os dados carregados tenham todos os campos esperados (usado no PC e no celular).
import { dadosVazios } from './padrao.js';

const ehObjeto = (v) => v && typeof v === 'object' && !Array.isArray(v);

function mesclar(padrao, valor) {
  if (!ehObjeto(padrao)) return valor === undefined ? padrao : valor;
  const saida = { ...padrao };
  if (!ehObjeto(valor)) return saida;
  for (const [k, v] of Object.entries(valor)) {
    saida[k] = k in padrao ? mesclar(padrao[k], v) : v;
  }
  return saida;
}

export function normalizar(bruto) {
  const base = dadosVazios();
  const b = ehObjeto(bruto) ? bruto : {};
  const d = { ...base, ...b };
  d.config = mesclar(base.config, b.config);
  for (const k of ['materias', 'blocos', 'tarefas', 'revisoes', 'sessoes', 'metas']) {
    d[k] = Array.isArray(b[k]) ? b[k] : [];
  }
  for (const m of d.metas) if (!Array.isArray(m.cumpridas)) m.cumpridas = [];
  d.conquistas = ehObjeto(b.conquistas) ? b.conquistas : {};
  d.avisosEnviados = ehObjeto(b.avisosEnviados) ? b.avisosEnviados : {};
  d.versao = 1;
  return d;
}
