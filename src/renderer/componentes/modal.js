import { esc } from '../util.js';

// campos: [{ nome, rotulo, tipo: text|number|select|color|date|time|textarea|checkbox, valor, opcoes?, obrigatorio?,
//            min?, max?, step?, dica?, mostrarSe?(valores) }]
// aoSalvar(valores) => string (erro) | void
// acoes: [{ texto, perigo?, aoClicar(valores) => boolean|void (true mantém aberto) }]
export function abrirModal({ titulo, campos = [], aoSalvar, textoSalvar = 'Salvar', acoes = [], conteudo = '', aoFechar }) {
  const fundo = document.createElement('div');
  fundo.className = 'modal-fundo';
  fundo.innerHTML = `
    <form class="modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" novalidate>
      <header><h2>${esc(titulo)}</h2><button type="button" class="icone-btn" data-fechar aria-label="Fechar">✕</button></header>
      <div class="modal-corpo">${conteudo}${campos.map(htmlCampo).join('')}</div>
      <p class="modal-erro" hidden></p>
      <footer>
        ${acoes.map((a, i) => `<button type="button" class="btn ${a.perigo ? 'perigo' : 'secundario'}" data-acao="${i}">${esc(a.texto)}</button>`).join('')}
        <span class="espaco"></span>
        <button type="button" class="btn secundario" data-fechar>Cancelar</button>
        ${aoSalvar ? `<button type="submit" class="btn primario">${esc(textoSalvar)}</button>` : ''}
      </footer>
    </form>`;
  document.body.append(fundo);
  const form = fundo.querySelector('form');
  const erro = fundo.querySelector('.modal-erro');

  const valores = () => {
    const v = {};
    for (const c of campos) {
      const el = form.elements[c.nome];
      if (!el) continue;
      v[c.nome] = c.tipo === 'checkbox' ? el.checked : c.tipo === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value;
    }
    return v;
  };
  const atualizarVisiveis = () => {
    const v = valores();
    for (const c of campos) {
      if (!c.mostrarSe) continue;
      form.querySelector(`[data-campo="${c.nome}"]`).hidden = !c.mostrarSe(v);
    }
  };
  const fechar = () => { fundo.remove(); document.removeEventListener('keydown', tecla); aoFechar?.(); };
  const tecla = (e) => { if (e.key === 'Escape') fechar(); };
  const mostrarErro = (msg) => { erro.textContent = msg; erro.hidden = !msg; };

  document.addEventListener('keydown', tecla);
  fundo.addEventListener('mousedown', (e) => { if (e.target === fundo) fechar(); });
  fundo.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', fechar));
  form.addEventListener('input', atualizarVisiveis);
  form.addEventListener('change', atualizarVisiveis);
  acoes.forEach((a, i) => fundo.querySelector(`[data-acao="${i}"]`).addEventListener('click', async () => {
    const manter = await a.aoClicar(valores());
    if (!manter) fechar();
  }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = valores();
    for (const c of campos) {
      const visivel = !c.mostrarSe || c.mostrarSe(v);
      if (visivel && c.obrigatorio && (v[c.nome] === '' || v[c.nome] === null)) {
        return mostrarErro(`Preencha "${c.rotulo}".`);
      }
    }
    const r = aoSalvar(v);
    if (typeof r === 'string') return mostrarErro(r);
    fechar();
  });
  atualizarVisiveis();
  setTimeout(() => form.querySelector('input:not([type=checkbox]),select,textarea')?.focus(), 30);
  return { fechar };
}

function htmlCampo(c) {
  const id = `campo-${c.nome}`;
  const attrs = [
    `id="${id}"`, `name="${c.nome}"`,
    c.obrigatorio ? 'required' : '',
    c.min !== undefined ? `min="${c.min}"` : '',
    c.max !== undefined ? `max="${c.max}"` : '',
    c.step !== undefined ? `step="${c.step}"` : '',
    c.placeholder ? `placeholder="${esc(c.placeholder)}"` : '',
  ].join(' ');
  let input;
  if (c.tipo === 'select') {
    input = `<select ${attrs}>${c.opcoes.map((o) => `<option value="${esc(o.valor)}" ${String(o.valor) === String(c.valor ?? '') ? 'selected' : ''}>${esc(o.texto)}</option>`).join('')}</select>`;
  } else if (c.tipo === 'textarea') {
    input = `<textarea ${attrs} rows="3">${esc(c.valor)}</textarea>`;
  } else if (c.tipo === 'checkbox') {
    return `<label class="campo campo-check" data-campo="${c.nome}"><input type="checkbox" ${attrs} ${c.valor ? 'checked' : ''}> <span>${esc(c.rotulo)}</span></label>`;
  } else {
    input = `<input type="${c.tipo || 'text'}" ${attrs} value="${esc(c.valor ?? '')}">`;
  }
  return `<label class="campo" data-campo="${c.nome}" for="${id}"><span>${esc(c.rotulo)}</span>${input}${c.dica ? `<small>${esc(c.dica)}</small>` : ''}</label>`;
}

export function confirmar(mensagem, { textoOk = 'Confirmar', perigo = false } = {}) {
  return new Promise((resolve) => {
    let ok = false;
    abrirModal({
      titulo: 'Confirmar',
      conteudo: `<p>${esc(mensagem)}</p>`,
      acoes: [{ texto: textoOk, perigo, aoClicar: () => { ok = true; } }],
      aoFechar: () => resolve(ok),
    });
  });
}

// opcoes: [{ valor, texto, perigo? }] → Promise<valor|null>
export function escolher(titulo, mensagem, opcoes) {
  return new Promise((resolve) => {
    let escolha = null;
    abrirModal({
      titulo,
      conteudo: `<p>${esc(mensagem)}</p>`,
      acoes: opcoes.map((o) => ({ texto: o.texto, perigo: o.perigo, aoClicar: () => { escolha = o.valor; } })),
      aoFechar: () => resolve(escolha),
    });
  });
}
