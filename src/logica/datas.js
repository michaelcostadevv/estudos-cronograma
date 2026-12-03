// Utilitários de data. Datas de calendário são strings locais "YYYY-MM-DD".

const pad = (n) => String(n).padStart(2, '0');

export function paraStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function deStr(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function hojeStr(agora = new Date()) {
  return paraStr(agora);
}

export function somarDias(dataStr, n) {
  const d = deStr(dataStr);
  d.setDate(d.getDate() + n);
  return paraStr(d);
}

export function diaSemana(dataStr) {
  return deStr(dataStr).getDay();
}

export function inicioSemana(dataStr) {
  const dia = diaSemana(dataStr);
  return somarDias(dataStr, -((dia + 6) % 7));
}

export function inicioMes(dataStr) {
  return dataStr.slice(0, 8) + '01';
}

export function fimMes(dataStr) {
  const d = deStr(dataStr);
  return paraStr(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

export function minutosDoDia(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function dataDeIso(iso) {
  return paraStr(new Date(iso));
}

export function diasEntre(a, b) {
  return Math.round((deStr(b) - deStr(a)) / 86400000);
}

// Só minutos completos contam como estudo (35 s não vira 1 min).
export function minutosRegistraveis(ms) {
  return Math.floor(ms / 60000);
}

export function formatarMin(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h && m) return `${h}h ${m}min`;
  if (h) return `${h}h`;
  return `${m}min`;
}

export function formatarData(dataStr) {
  const [y, m, d] = dataStr.split('-');
  return `${d}/${m}/${y}`;
}

export const NOMES_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
