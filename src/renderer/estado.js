import { atualizarCumpridas } from '../logica/metas.js';
import { verificarConquistas, CONQUISTAS } from '../logica/conquistas.js';
import { hojeStr, minutosRegistraveis } from '../logica/datas.js';
import { toast } from './componentes/toast.js';

export const estado = { dados: null };

const ouvintes = new Set();
const ouvintesSalvar = new Set();

// Chamado depois de cada gravação bem-sucedida (usado pela sincronização).
export function aoSalvar(cb) { ouvintesSalvar.add(cb); }
let timerSalvar = null;

export async function iniciar() {
  const r = await window.api.carregar();
  estado.dados = r.dados;
  if (r.aviso) setTimeout(() => toast(r.aviso, 'erro', 8000), 500);
  posProcessar(true);
}

export function aoMudar(cb) {
  ouvintes.add(cb);
  return () => ouvintes.delete(cb);
}

export function alterar(fn) {
  fn(estado.dados);
  posProcessar(false);
  agendarSalvar();
  for (const cb of ouvintes) cb();
}

// Substitui todos os dados (importar / apagar tudo).
export function substituir(novos) {
  estado.dados = novos;
  agendarSalvar();
  for (const cb of ouvintes) cb();
}

function posProcessar(silencioso) {
  const d = estado.dados;
  const metas = atualizarCumpridas(d, hojeStr());
  if (!silencioso) for (const id of metas) toast('🎯 Meta cumprida! Parabéns!', 'sucesso');
  if (!d.config.conquistas.ativas) return;
  const novas = verificarConquistas(d, new Date().toISOString());
  if (novas.length || metas.length) agendarSalvar();
  if (silencioso || !d.config.conquistas.avisos) return;
  for (const id of novas) {
    const c = CONQUISTAS.find((x) => x.id === id);
    toast(`${c.icone} Conquista desbloqueada: ${c.nome}`, 'conquista', 5000);
    window.api.notificar('Conquista desbloqueada!', `${c.icone} ${c.nome} — ${c.descricao}`);
  }
}

function agendarSalvar() {
  clearTimeout(timerSalvar);
  timerSalvar = setTimeout(salvarAgora, 300);
}

export async function salvarAgora() {
  clearTimeout(timerSalvar);
  try {
    await window.api.salvar(estado.dados);
  } catch {
    toast('Não foi possível salvar. Vou tentar de novo na próxima alteração.', 'erro');
    return;
  }
  for (const cb of ouvintesSalvar) { try { cb(); } catch (e) { console.error(e); } }
}

export function registrarSessao(materiaId, inicioIso, minutos, tipo) {
  const min = minutosRegistraveis(minutos * 60000);
  if (min < 1) return false;
  alterar((d) => d.sessoes.push({ id: crypto.randomUUID(), materiaId: materiaId || null, inicio: inicioIso, minutos: min, tipo }));
  return true;
}

// Ao sair do app, o processo principal pede para gravar o que estiver pendente antes de fechar.
const tarefasAoSair = [];
export function aoSair(fn) { tarefasAoSair.push(fn); }
window.api.aoAntesDeSair(async () => {
  for (const fn of tarefasAoSair) { try { fn(); } catch (e) { console.error('Erro ao preparar saída', e); } }
  await salvarAgora();
  window.api.prontoParaSair();
});
// Celular: ao ir para segundo plano, só grava (o timer continua contando pelo relógio).
window.api.aoSegundoPlano?.(() => salvarAgora());
