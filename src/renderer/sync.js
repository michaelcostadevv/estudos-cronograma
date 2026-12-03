// Sincronização entre aparelhos (PC, celular, tablet) pela conta no Supabase.
// Os dados continuam salvos no aparelho; com a conta conectada, cada mudança também vai para a nuvem
// e as mudanças feitas em outro aparelho chegam quando o app abre, volta ao primeiro plano ou a cada minuto.
// Regra de conflito: vale a versão alterada por último (o documento inteiro).
import { estado, substituir, aoSalvar } from './estado.js';
import { normalizar } from '../logica/normalizar.js';
import { escolher } from './componentes/modal.js';
import { toast } from './componentes/toast.js';

const URL_BASE = 'https://fgypxzodkvqiaugngqxc.supabase.co';
const CHAVE_PUBLICA = 'sb_publishable_gsNH7TLS9G2I0KDn_JAqQg_CErSNW2s'; // chave pública (feita para ficar no app)
const K_SESSAO = 'estudos-cronograma:sessao';
const K_META = 'estudos-cronograma:sync';

const ouvintes = new Set();
let sessao = lerJson(K_SESSAO);
let meta = lerJson(K_META) || {};
let timerEnvio = null;
let ocupado = false;
let ultimoErro = null;

function lerJson(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function gravarJson(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço */ } }
const salvarMeta = () => gravarJson(K_META, meta);
const avisar = () => { for (const cb of ouvintes) cb(); };

// O que vai para a nuvem: tudo, menos os avisos já enviados (cada aparelho controla os seus).
function conteudo(d) {
  const { avisosEnviados, ...resto } = d;
  return JSON.stringify(resto);
}

export const status = () => ({ conectado: !!sessao, email: sessao?.email, ultimaSync: meta.ultimaSyncLocal, ocupado, erro: ultimoErro });
export function aoMudarSync(cb) { ouvintes.add(cb); return () => ouvintes.delete(cb); }

// ---- Autenticação (API do Supabase Auth) ----
async function auth(caminho, corpo) {
  const r = await fetch(`${URL_BASE}/auth/v1/${caminho}`, {
    method: 'POST',
    headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(traduzirErro(j)); e.recusado = r.status >= 400 && r.status < 500; throw e; }
  return j;
}

function traduzirErro(j) {
  const m = `${j.error_code || ''} ${j.msg || j.message || j.error_description || j.error || ''}`.toLowerCase();
  if (m.includes('invalid_credentials') || m.includes('invalid login')) return 'E-mail ou senha incorretos.';
  if (m.includes('email_not_confirmed') || m.includes('not confirmed')) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (m.includes('already') || m.includes('user_already_exists')) return 'Já existe uma conta com esse e-mail. Use "Entrar".';
  if (m.includes('weak_password') || m.includes('at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('rate') || m.includes('over_email_send')) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  if (m.includes('invalid') && m.includes('email')) return 'E-mail inválido.';
  return j.msg || j.message || j.error_description || 'Não foi possível falar com o servidor.';
}

function guardarSessao(j) {
  sessao = {
    access: j.access_token,
    refresh: j.refresh_token,
    expira: Date.now() + (j.expires_in - 60) * 1000,
    userId: j.user?.id,
    email: j.user?.email,
  };
  gravarJson(K_SESSAO, sessao);
}

async function token() {
  if (!sessao) throw new Error('Não conectado.');
  if (Date.now() < sessao.expira) return sessao.access;
  try {
    guardarSessao(await auth('token?grant_type=refresh_token', { refresh_token: sessao.refresh }));
  } catch (e) {
    if (e.recusado) { sair(); toast('Sua sessão expirou. Entre de novo em Configurações → Conta.', 'erro', 8000); }
    throw e;
  }
  return sessao.access;
}

export async function criarConta(email, senha) {
  const j = await auth(`signup?redirect_to=${encodeURIComponent('https://michaelcostadevv.github.io/estudos-cronograma/')}`, { email, password: senha });
  if (j.access_token) { guardarSessao(j); await primeiraSync(); return { entrou: true }; }
  return { entrou: false }; // precisa confirmar o e-mail
}

export async function entrar(email, senha) {
  guardarSessao(await auth('token?grant_type=password', { email, password: senha }));
  avisar();
  await primeiraSync();
}

export function sair() {
  fetch(`${URL_BASE}/auth/v1/logout`, { method: 'POST', headers: { apikey: CHAVE_PUBLICA, Authorization: `Bearer ${sessao?.access}` } }).catch(() => {});
  sessao = null;
  meta = {};
  gravarJson(K_SESSAO, null);
  salvarMeta();
  avisar();
}

// ---- Dados na nuvem ----
async function rest(metodo, caminho, corpo, extras = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/${caminho}`, {
    method: metodo,
    headers: { apikey: CHAVE_PUBLICA, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...extras },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(`Servidor respondeu ${r.status}`);
  const texto = await r.text(); // com "return=minimal" o servidor responde sem corpo
  return texto ? JSON.parse(texto) : null;
}

async function baixar() {
  const linhas = await rest('GET', 'dados_usuario?select=dados,atualizado_em');
  return linhas[0] || null;
}

async function enviar() {
  const agora = new Date().toISOString();
  const atual = conteudo(estado.dados);
  await rest('POST', 'dados_usuario', { user_id: sessao.userId, dados: JSON.parse(atual), atualizado_em: agora },
    { Prefer: 'resolution=merge-duplicates,return=minimal' });
  meta.ultimaSyncRemota = agora;
  meta.ultimaSyncLocal = agora;
  meta.conteudoSync = hash(atual);
  meta.alteradoLocal = false;
  salvarMeta();
}

function aplicarRemoto(linha) {
  const enviados = estado.dados.avisosEnviados;
  const novos = normalizar(linha.dados);
  novos.avisosEnviados = enviados;
  meta.ultimaSyncRemota = linha.atualizado_em;
  meta.ultimaSyncLocal = new Date().toISOString();
  meta.conteudoSync = hash(conteudo(novos));
  meta.alteradoLocal = false;
  salvarMeta();
  substituir(novos);
}

// Hash simples só para saber se o conteúdo mudou desde a última sincronização.
function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `${s.length}:${h}`;
}

async function comTrava(fn) {
  if (ocupado || !sessao) return;
  ocupado = true; avisar();
  try { await fn(); ultimoErro = null; } catch (e) { ultimoErro = e.message; console.warn('Sincronização', e); }
  finally { ocupado = false; avisar(); }
}

// Primeiro login neste aparelho: decide de onde vêm os dados.
async function decidirPrimeira() {
  const remoto = await baixar();
  const temLocal = estado.dados.materias.length || estado.dados.tarefas.length || estado.dados.blocos.length || estado.dados.sessoes.length;
  if (!remoto) return enviar();
  if (!temLocal || hash(conteudo(normalizar(remoto.dados))) === hash(conteudo(estado.dados))) return aplicarRemoto(remoto);
  const escolha = await escolher('Já existem dados na sua conta',
    'Este aparelho também tem dados. Qual versão você quer manter? A outra será substituída.',
    [{ valor: 'conta', texto: 'Usar os da conta' }, { valor: 'aparelho', texto: 'Usar os deste aparelho', perigo: true }]);
  if (escolha === 'aparelho') return enviar();
  return aplicarRemoto(remoto); // padrão seguro: a conta
}

const primeiraSync = () => comTrava(decidirPrimeira);

// Sincronização normal (ao abrir, ao voltar para o app e a cada minuto).
export function sincronizar() {
  return comTrava(async () => {
    if (!meta.ultimaSyncRemota) return decidirPrimeira();
    const remoto = await baixar();
    const remotoMudou = remoto && remoto.atualizado_em !== meta.ultimaSyncRemota;
    if (remotoMudou && meta.alteradoLocal) {
      // os dois mudaram: vale o mais recente
      if (new Date(remoto.atualizado_em) > new Date(meta.alteradoEm || 0)) aplicarRemoto(remoto);
      else await enviar();
    } else if (remotoMudou) aplicarRemoto(remoto);
    else if (meta.alteradoLocal || !remoto) await enviar();
    else { meta.ultimaSyncLocal = new Date().toISOString(); salvarMeta(); }
  });
}

// Cada vez que o app grava, marca a mudança e envia alguns segundos depois.
aoSalvar(() => {
  if (!sessao) return;
  if (hash(conteudo(estado.dados)) === meta.conteudoSync) return; // nada novo (ex.: acabou de chegar da nuvem)
  meta.alteradoLocal = true;
  meta.alteradoEm = new Date().toISOString();
  salvarMeta();
  clearTimeout(timerEnvio);
  timerEnvio = setTimeout(() => sincronizar(), 3000);
});

export function iniciarSync() {
  sincronizar(); // sem conta conectada, não faz nada
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar(); });
  window.addEventListener('focus', () => sincronizar());
  window.addEventListener('online', () => sincronizar());
  setInterval(() => { if (document.visibilityState === 'visible') sincronizar(); }, 60_000);
}
