import { estado, alterar, substituir, salvarAgora } from '../estado.js';
import { confirmar } from '../componentes/modal.js';
import { toast } from '../componentes/toast.js';
import { esc, lerListaDias } from '../util.js';
import { NOMES_DIAS } from '../../logica/datas.js';
import { dadosVazios } from '../../logica/padrao.js';
import { status as statusSync, entrar, criarConta, sair, sincronizar, aoMudarSync } from '../sync.js';

const TELAS_NOMES = { hoje: 'Hoje', grade: 'Grade semanal', tarefas: 'Tarefas', pomodoro: 'Pomodoro', metas: 'Metas', conquistas: 'Conquistas', progresso: 'Progresso', materias: 'Matérias' };

// Lê/grava um caminho tipo "pomodoro.foco" em config.
const ler = (c, caminho) => caminho.split('.').reduce((o, k) => o?.[k], c);
function gravar(caminho, valor) {
  alterar((d) => {
    const partes = caminho.split('.');
    const ult = partes.pop();
    partes.reduce((o, k) => o[k], d.config)[ult] = valor;
  });
}

const linha = (titulo, desc, controle) => `<div class="config-linha"><div><div>${titulo}</div>${desc ? `<div class="desc">${desc}</div>` : ''}</div><div class="controle">${controle}</div></div>`;
const check = (c, caminho) => `<input type="checkbox" data-cfg="${caminho}" data-tipo="bool" ${ler(c, caminho) ? 'checked' : ''}>`;
const numero = (c, caminho, min, max, sufixo = '') => `<input type="number" data-cfg="${caminho}" data-tipo="num" min="${min}" max="${max}" value="${ler(c, caminho)}" style="width:90px">${sufixo ? `<span>${sufixo}</span>` : ''}`;
const hora = (c, caminho) => `<input type="time" data-cfg="${caminho}" data-tipo="txt" value="${ler(c, caminho)}">`;
const selecao = (c, caminho, opcoes, tipo = 'txt') => `<select data-cfg="${caminho}" data-tipo="${tipo}">${opcoes.map(([v, t]) => `<option value="${v}" ${String(ler(c, caminho)) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;

export function render(el) {
  const c = estado.dados.config;
  const plataforma = window.api.plataforma || 'pc';
  const pc = plataforma === 'pc';
  const ondeFicam = { pc: 'computador', mobile: 'aparelho', web: 'navegador' }[plataforma];
  el.innerHTML = `
    <div class="cabecalho"><div><h1>Configurações</h1><p class="sub">Tudo aqui é do seu jeito. As mudanças são salvas na hora.</p></div></div>

    ${secaoConta()}

    <section class="cartao"><h3>Aparência</h3><div class="config-secao">
      ${linha('Tema', '', selecao(c, 'tema', [['sistema', 'Seguir o sistema'], ['claro', 'Claro'], ['escuro', 'Escuro']]))}
      ${linha('Cor de destaque', 'Usada em botões, barras e no menu.', `<input type="color" data-cfg="corDestaque" data-tipo="txt" value="${esc(c.corDestaque)}">`)}
      ${linha('Tela inicial', 'Qual tela abre primeiro.', selecao(c, 'telaInicial', Object.entries(TELAS_NOMES)))}
      ${linha('Telas no menu', 'Desmarque as que você não usa.', `<div class="checks">${Object.entries(TELAS_NOMES).map(([id, n]) => `<label><input type="checkbox" data-tela="${id}" ${c.telasOcultas.includes(id) ? '' : 'checked'}>${n}</label>`).join('')}</div>`)}
      ${linha('Dias na grade semanal', '', `<div class="checks">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" data-dia="${d}" ${c.diasVisiveis.includes(d) ? 'checked' : ''}>${NOMES_DIAS[d].slice(0, 3)}</label>`).join('')}</div>`)}
    </div></section>

    <section class="cartao"><h3>Estudo</h3><div class="config-secao">
      ${linha('Meta diária de estudo', 'Aparece em "Hoje" e no gráfico. 0 = sem meta.', `<input type="number" data-meta-diaria min="0" max="24" step="0.5" value="${c.metaDiariaMin / 60}" style="width:90px"><span>horas</span>`)}
      ${linha('Intervalos de revisão', 'Dias depois de concluir uma tarefa. Ex.: 1, 7, 30. Vazio = sem revisões.', `<input type="text" data-revisoes value="${esc(c.revisoesDias.join(', '))}" style="width:160px">`)}
    </div></section>

    <section class="cartao"><h3>Pomodoro</h3><div class="config-secao">
      ${linha('Foco', '', numero(c, 'pomodoro.foco', 1, 180, 'min'))}
      ${linha('Pausa curta', '', numero(c, 'pomodoro.pausaCurta', 1, 60, 'min'))}
      ${linha('Pausa longa', '', numero(c, 'pomodoro.pausaLonga', 1, 120, 'min'))}
      ${linha('Ciclos até a pausa longa', '', numero(c, 'pomodoro.ciclosAteLonga', 1, 12))}
      ${linha('Som ao terminar', '', check(c, 'pomodoro.som'))}
      ${linha('Notificação ao terminar', { pc: 'Quando o app não está em foco.', mobile: 'Mesmo com o app fechado.', web: 'Quando o app não está em foco (com ele aberto).' }[plataforma], check(c, 'pomodoro.notificacao'))}
      ${linha('Iniciar a próxima fase automaticamente', '', check(c, 'pomodoro.autoIniciar'))}
    </div></section>

    <section class="cartao"><h3>Avisos</h3><div class="config-secao">
      ${linha('Aviso antes dos blocos da grade', 'Cada bloco pode ter o seu próprio tempo.', selecao(c, 'avisos.antesMin', [['0', 'Desligado'], ['5', '5 min antes'], ['10', '10 min antes'], ['15', '15 min antes'], ['30', '30 min antes'], ['60', '1 hora antes']], 'num'))}
      ${linha('Aviso no início do bloco', '', check(c, 'avisos.noInicio'))}
      ${linha('Revisões do dia', 'Avisa se houver revisões pendentes.', `${check(c, 'avisos.revisoes.ativo')}${hora(c, 'avisos.revisoes.hora')}`)}
      ${linha('Tarefas com prazo', 'Avisa tarefas vencendo hoje ou atrasadas.', `${check(c, 'avisos.tarefas.ativo')}${hora(c, 'avisos.tarefas.hora')}`)}
      ${linha('Meta diária não cumprida', 'Precisa de uma meta diária definida acima.', `${check(c, 'avisos.metaDiaria.ativo')}${hora(c, 'avisos.metaDiaria.hora')}`)}
      ${linha('Não perturbe', 'Nenhum aviso neste intervalo.', `${check(c, 'avisos.naoPerturbe.ativo')}${hora(c, 'avisos.naoPerturbe.de')}<span>até</span>${hora(c, 'avisos.naoPerturbe.ate')}`)}
      ${pc ? linha('Continuar na bandeja ao fechar', 'Necessário para receber avisos com a janela fechada. Para sair de vez, use "Sair" no ícone da bandeja.', check(c, 'bandeja')) : ''}
      ${pc ? linha('Iniciar com o Windows', 'Abre minimizado na bandeja (só no app instalado).', check(c, 'iniciarComWindows')) : ''}
      ${plataforma === 'web' ? linha('Sobre os avisos', 'No navegador, os avisos só chegam com o app aberto (pode ser em outra aba ou minimizado). Permita as notificações quando o navegador pedir.', '') : ''}
      ${linha('Testar aviso', '', '<button class="btn secundario pequeno" data-testar>Enviar aviso de teste</button>')}
    </div></section>

    <section class="cartao"><h3>Conquistas</h3><div class="config-secao">
      ${linha('Conquistas ativadas', '', check(c, 'conquistas.ativas'))}
      ${linha('Avisar quando desbloquear', '', check(c, 'conquistas.avisos'))}
    </div></section>

    <section class="cartao"><h3>Dados</h3><div class="config-secao">
      ${linha('Backup', `Seus dados ficam só neste ${ondeFicam}.${plataforma === 'web' ? ' Exporte um backup de vez em quando: limpar os dados do navegador apaga tudo.' : ''}`, `<button class="btn secundario pequeno" data-exportar>Exportar</button><button class="btn secundario pequeno" data-importar>Importar</button>${pc ? '<button class="btn secundario pequeno" data-pasta>Abrir pasta</button>' : ''}`)}
      ${linha('Apagar tudo', 'Remove matérias, grade, tarefas, histórico, metas e conquistas.', '<button class="btn perigo pequeno" data-apagar>Apagar tudo</button>')}
    </div></section>`;

  ligarConta(el);

  el.querySelectorAll('[data-cfg]').forEach((inp) => inp.addEventListener('change', () => {
    const t = inp.dataset.tipo;
    let v = t === 'bool' ? inp.checked : t === 'num' ? Number(inp.value) : inp.value;
    if (t === 'num' && inp.type === 'number') {
      const min = Number(inp.min), max = Number(inp.max);
      if (!Number.isFinite(v) || v < min || v > max || !Number.isInteger(v)) {
        toast(`Use um número inteiro entre ${min} e ${max}.`, 'erro');
        inp.value = ler(estado.dados.config, inp.dataset.cfg);
        return;
      }
    }
    if (t === 'txt' && inp.type === 'time' && !v) { inp.value = ler(estado.dados.config, inp.dataset.cfg); return; }
    gravar(inp.dataset.cfg, v);
    if (['bandeja', 'iniciarComWindows'].includes(inp.dataset.cfg)) window.api.aplicarConfigSistema();
  }));

  el.querySelectorAll('[data-tela]').forEach((inp) => inp.addEventListener('change', () => {
    alterar((d) => {
      const s = new Set(d.config.telasOcultas);
      inp.checked ? s.delete(inp.dataset.tela) : s.add(inp.dataset.tela);
      if (s.size >= Object.keys(TELAS_NOMES).length) { s.delete('hoje'); toast('Pelo menos uma tela precisa ficar visível.'); }
      d.config.telasOcultas = [...s];
    });
  }));

  el.querySelectorAll('[data-dia]').forEach((inp) => inp.addEventListener('change', () => {
    const marcados = [...el.querySelectorAll('[data-dia]:checked')].map((x) => Number(x.dataset.dia));
    if (!marcados.length) { inp.checked = true; return toast('Mantenha pelo menos um dia na grade.'); }
    gravar('diasVisiveis', marcados);
  }));

  el.querySelector('[data-meta-diaria]').addEventListener('change', (e) => {
    const h = Number(e.target.value);
    if (!Number.isFinite(h) || h < 0 || h > 24) { e.target.value = c.metaDiariaMin / 60; return toast('Use um valor entre 0 e 24 horas.', 'erro'); }
    gravar('metaDiariaMin', Math.round(h * 60));
  });

  el.querySelector('[data-revisoes]').addEventListener('change', (e) => {
    const dias = lerListaDias(e.target.value);
    if (!dias) { e.target.value = estado.dados.config.revisoesDias.join(', '); return toast('Use números inteiros positivos separados por vírgula (ex.: 1, 7, 30).', 'erro'); }
    gravar('revisoesDias', dias);
    toast(dias.length ? `Revisões: ${dias.join(', ')} dias depois.` : 'Revisões desligadas.', 'sucesso');
  });

  el.querySelector('[data-testar]').addEventListener('click', () => window.api.notificar('Aviso de teste', 'Se você está vendo isto, os avisos estão funcionando! 🎉'));
  el.querySelector('[data-pasta]')?.addEventListener('click', () => window.api.abrirPastaDados());
  el.querySelector('[data-exportar]').addEventListener('click', async () => {
    await salvarAgora();
    if (await window.api.exportar(estado.dados)) toast('Backup exportado.', 'sucesso');
  });
  el.querySelector('[data-importar]').addEventListener('click', async () => {
    const r = await window.api.importar();
    if (!r) return;
    if (r.erro) return toast(r.erro, 'erro');
    if (!await confirmar('Importar este backup vai substituir todos os dados atuais. Continuar?', { textoOk: 'Substituir', perigo: true })) return;
    substituir(r.dados);
    window.api.aplicarConfigSistema();
    toast('Backup importado.', 'sucesso');
  });
  el.querySelector('[data-apagar]').addEventListener('click', async () => {
    if (!await confirmar('Apagar TODOS os seus dados? Isso não pode ser desfeito. (Dica: exporte um backup antes.)', { textoOk: 'Sim, apagar', perigo: true })) return;
    if (!await confirmar('Tem certeza mesmo? Última confirmação.', { textoOk: 'Apagar tudo', perigo: true })) return;
    substituir(dadosVazios());
    window.api.aplicarConfigSistema();
    toast('Todos os dados foram apagados.');
  });
}

// ---- Conta e sincronização ----
function horaCurta(iso) {
  if (!iso) return 'ainda não';
  const d = new Date(iso);
  const hoje = new Date().toDateString() === d.toDateString();
  return hoje ? `hoje às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function secaoConta() {
  const s = statusSync();
  if (s.conectado) {
    const situacao = s.ocupado ? 'Sincronizando…' : s.erro ? `⚠️ Sem conexão com a nuvem (${esc(s.erro)}). Seus dados estão salvos aqui e sobem quando a conexão voltar.` : `✅ Última sincronização: ${horaCurta(s.ultimaSync)}`;
    return `<section class="cartao" id="secao-conta"><h3>Conta e sincronização</h3><div class="config-secao">
      ${linha(`Conectado como <strong>${esc(s.email)}</strong>`, `Entre com esta mesma conta no celular, tablet e PC: tudo fica igual em todos. ${situacao}`,
        '<button class="btn secundario pequeno" data-sync-agora>Sincronizar agora</button><button class="btn secundario pequeno" data-sync-sair>Sair</button>')}
    </div></section>`;
  }
  return `<section class="cartao" id="secao-conta"><h3>Conta e sincronização</h3><div class="config-secao">
    ${linha('Usar nos seus aparelhos', 'Crie uma conta (ou entre) para seus dados ficarem iguais no PC, celular e tablet.', '')}
    <form class="conta-form" data-conta-form autocomplete="on">
      <input type="email" name="email" placeholder="E-mail" required autocomplete="email">
      <input type="password" name="senha" placeholder="Senha (mín. 6 caracteres)" required minlength="6" autocomplete="current-password">
      <div class="conta-botoes">
        <button class="btn primario pequeno" type="submit" data-acao="entrar">Entrar</button>
        <button class="btn secundario pequeno" type="submit" data-acao="criar">Criar conta</button>
      </div>
    </form>
  </div></section>`;
}

let desligarSync = null;
function ligarConta(el) {
  desligarSync?.();
  desligarSync = aoMudarSync(() => {
    const atual = el.querySelector('#secao-conta');
    if (!atual || !el.isConnected) return;
    if (atual.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // não apaga o que está sendo digitado
    atual.outerHTML = secaoConta();
    ligarConta(el);
  });
  el.querySelector('[data-sync-agora]')?.addEventListener('click', () => sincronizar());
  el.querySelector('[data-sync-sair]')?.addEventListener('click', async () => {
    if (!await confirmar('Sair da conta neste aparelho? Seus dados continuam aqui, mas param de sincronizar.', { textoOk: 'Sair' })) return;
    sair();
    toast('Você saiu da conta.');
  });
  const form = el.querySelector('[data-conta-form]');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const acao = e.submitter?.dataset.acao || 'entrar';
    const email = form.email.value.trim();
    const senha = form.senha.value;
    const botoes = form.querySelectorAll('button');
    botoes.forEach((b) => { b.disabled = true; });
    try {
      if (acao === 'criar') {
        const r = await criarConta(email, senha);
        if (r.entrou) toast('Conta criada e conectada! ☁️', 'sucesso');
        else toast('Conta criada! Abra o e-mail que enviamos, clique no link de confirmação e depois toque em "Entrar".', 'sucesso', 10000);
      } else {
        await entrar(email, senha);
        toast('Conectado! Seus dados agora sincronizam. ☁️', 'sucesso');
      }
    } catch (err) {
      toast(err.message, 'erro', 6000);
    } finally {
      botoes.forEach((b) => { b.disabled = false; });
    }
    const atual = el.querySelector('#secao-conta');
    if (atual) { atual.outerHTML = secaoConta(); ligarConta(el); }
  });
}
