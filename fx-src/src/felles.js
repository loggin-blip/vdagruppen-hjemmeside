// Felles småting for effektene.
export function stil(id, css) {
  if (document.getElementById(id)) return;
  const s = document.createElement('style');
  s.id = id;
  s.textContent = css;
  document.head.appendChild(s);
}

// Kaller paa(true/false) når elementet er synlig og fanen er aktiv.
export function synlig(el, paa) {
  let inne = false, sist = null;
  const meld = () => {
    const naa = inne && !document.hidden;
    if (naa !== sist) { sist = naa; paa(naa); }
  };
  new IntersectionObserver((e) => { inne = e[0].isIntersecting; meld(); }).observe(el);
  document.addEventListener('visibilitychange', meld);
}
