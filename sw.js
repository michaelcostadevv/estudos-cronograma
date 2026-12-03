// Service worker: guarda o app no aparelho para abrir sem internet.
// VERSAO e ARQUIVOS são preenchidos por scripts/build-web.js.
const VERSAO = 'b791d8af53e3';
const ARQUIVOS = ["./","api-web.js","assets/icone.png","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","index.html","manifest.webmanifest","src/logica/avisos.js","src/logica/conquistas.js","src/logica/datas.js","src/logica/estatisticas.js","src/logica/metas.js","src/logica/normalizar.js","src/logica/padrao.js","src/logica/planejar-avisos.js","src/logica/revisoes.js","src/renderer/app.js","src/renderer/componentes/grafico.js","src/renderer/componentes/modal.js","src/renderer/componentes/toast.js","src/renderer/estado.js","src/renderer/estilos.css","src/renderer/nav.js","src/renderer/sync.js","src/renderer/telas/configuracoes.js","src/renderer/telas/conquistas.js","src/renderer/telas/grade.js","src/renderer/telas/hoje.js","src/renderer/telas/materias.js","src/renderer/telas/metas.js","src/renderer/telas/pomodoro.js","src/renderer/telas/progresso.js","src/renderer/telas/tarefas.js","src/renderer/util.js"];
const CACHE = `estudos-${VERSAO}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('estudos-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).catch(() => caches.match('./index.html'))),
  );
});

// Toque na notificação: abre (ou foca) o app e, se for de um bloco, vai para o Pomodoro.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const materiaId = e.notification.data?.materiaId;
  e.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const janela = janelas[0] || await self.clients.openWindow('./');
    if (!janela) return;
    await janela.focus?.();
    if (materiaId !== undefined) janela.postMessage({ tipo: 'abrir-pomodoro', materiaId });
  })());
});
