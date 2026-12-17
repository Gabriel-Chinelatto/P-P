// Tema claro/escuro. A escolha fica no perfil de cada um e numa cópia local para abrir sem "piscar".

const mq = window.matchMedia('(prefers-color-scheme: dark)');

export function aplicarTema(pref = 'auto') {
  try {
    localStorage.setItem('pp-tema', pref);
  } catch {
    /* ignora */
  }
  const escuro = pref === 'escuro' || (pref === 'auto' && mq.matches);
  document.documentElement.dataset.theme = escuro ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = escuro ? '#141014' : '#FBF6F3';
}

mq.addEventListener?.('change', () => {
  if ((localStorage.getItem('pp-tema') || 'auto') === 'auto') aplicarTema('auto');
});
