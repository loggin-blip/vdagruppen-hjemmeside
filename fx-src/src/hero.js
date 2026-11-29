// Hero: WebGPU-tråder tegnet med vgpu (vercel-labs/vgpu). Faller tilbake til SVG-linjene.
import { clock, effect, frameLoop, init, surface } from 'vgpu';
import shader from './hero.wgsl';
import { stil, synlig } from './felles.js';

export default async function hero(sek) {
  if (!navigator.gpu) return;
  const svg = sek.querySelector('.mo-flyt');
  stil('fx-hero-css', '.fx-hero{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1}.mo-flyt{transition:opacity 1.2s ease}.fx-hero-paa .mo-flyt{opacity:0}');
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-hero';
  canvas.setAttribute('aria-hidden', 'true');
  if (getComputedStyle(sek).position === 'static') sek.style.position = 'relative';
  sek.insertBefore(canvas, sek.firstChild);

  let gpu;
  try {
    gpu = await init();
    const flate = surface(gpu, canvas, { dpr: [1, 1.5], alphaMode: 'premultiplied' });
    const maal = { x: 0.5, y: -1 }, mus = { x: 0.5, y: -1 };
    const traader = effect(gpu, shader, {
      set: { params: { time: 0, aspect: 1.8, px: 0.0016, inn: 0, mouse: [0.5, -1] } },
    });
    await traader.compile(flate);
    addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      maal.x = (e.clientX - r.left) / r.width;
      maal.y = (e.clientY - r.top) / r.height;
    }, { passive: true });

    const tid = clock(gpu);
    let inn = 0, loop = null;
    const tegn = (frame) => {
      const r = canvas.getBoundingClientRect();
      mus.x += (maal.x - mus.x) * 0.06;
      mus.y += (maal.y - mus.y) * 0.06;
      inn = Math.min(1, inn + 0.012);
      traader.set({ params: { time: tid.time, aspect: r.width / r.height, px: 1.2 / r.height, inn, mouse: [mus.x, mus.y] } });
      frame.pass(flate, traader);
    };
    synlig(sek, (paa) => {
      if (paa && !loop) loop = frameLoop(gpu, tegn);
      else if (!paa && loop) { loop.stop(); loop = null; }
    });
    if (svg) sek.classList.add('fx-hero-paa');
  } catch (e) {
    canvas.remove();
    sek.classList.remove('fx-hero-paa');
    if (gpu) gpu.dispose();
  }
}
