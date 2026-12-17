(() => {
  const button = document.getElementById('installApp');
  const help = document.getElementById('installHelp');
  const display = window.matchMedia('(display-mode: standalone)');
  let deferred = null;
  const installed = () => display.matches || navigator.standalone === true;
  function sync() { button.hidden = installed(); if (installed()) help.hidden = true; }
  function explain() {
    const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    help.textContent = apple ? 'Im Browser: Teilen → Zum Home-Bildschirm.' : 'Im Browser-Menü: App installieren oder Zum Startbildschirm hinzufügen.';
    help.hidden = false;
  }
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferred = event; sync(); });
  window.addEventListener('appinstalled', () => { deferred = null; button.hidden = true; help.hidden = true; });
  display.addEventListener?.('change', sync);
  button.addEventListener('click', async () => {
    if (installed()) { sync(); return; }
    if (!deferred) { explain(); return; }
    const event = deferred; deferred = null; button.disabled = true;
    try { await event.prompt(); const choice = await event.userChoice; if (choice?.outcome === 'accepted') help.hidden = true; }
    catch { explain(); } finally { button.disabled = false; sync(); }
  });
  sync();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js', {scope:'./',updateViaCache:'none'}).catch(error => console.warn('PWA:', error));
  }
})();
