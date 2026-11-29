/* VDA fx: laster effektene først når siden er ferdig og seksjonen nærmer seg.
   Kjører ikke på mobil, ved «reduser bevegelse», datasparing eller svak maskin.
   Uten dette skriptet ser siden ut som før. */
(function () {
  var d = document, w = window;
  if (!('IntersectionObserver' in w) || !w.matchMedia) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(min-width: 992px) and (hover: hover) and (pointer: fine)').matches) return;
  var c = navigator.connection;
  if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return;
  if (navigator.deviceMemory && navigator.deviceMemory < 4) return;
  var base = d.currentScript.src.replace(/laster\.js.*$/, '');

  function naar(el, fil, margin) {
    if (!el) return;
    var io = new IntersectionObserver(function (e) {
      if (!e[0].isIntersecting) return;
      io.disconnect();
      import(base + fil).then(function (m) { return m.default(el); }).catch(function () {});
    }, { rootMargin: margin || '300px' });
    io.observe(el);
  }
  function start() {
    naar(d.getElementById('top'), 'hero.js', '0px');
    naar(d.getElementById('tro'), 'blekk.js');
    naar(d.querySelector('#om .om5-org'), 'himmel.js', '500px');
    naar(d.getElementById('kontakt'), 'logo.js');
  }
  function idle() { (w.requestIdleCallback || function (f) { setTimeout(f, 300); })(start, { timeout: 2500 }); }
  if (d.readyState === 'complete') idle(); else w.addEventListener('load', idle);
})();
