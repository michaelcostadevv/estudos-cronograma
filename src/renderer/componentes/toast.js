let caixa = null;

export function toast(msg, tipo = 'info', duracao = 3500) {
  if (!caixa) {
    caixa = document.createElement('div');
    caixa.className = 'toasts';
    document.body.append(caixa);
  }
  const t = document.createElement('div');
  t.className = `toast toast-${tipo}`;
  t.setAttribute('role', 'status');
  t.textContent = msg;
  caixa.append(t);
  setTimeout(() => {
    t.classList.add('saindo');
    setTimeout(() => t.remove(), 250);
  }, duracao);
}
