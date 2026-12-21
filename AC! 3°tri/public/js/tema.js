// Carrega antes da página para não piscar o tema errado.
(function () {
  var t = null;
  try { t = localStorage.getItem('dragea-tema'); } catch (e) {}
  if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  document.documentElement.dataset.tema = t;
})();
