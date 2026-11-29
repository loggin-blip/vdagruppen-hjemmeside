// Kontakt: VDA-merket i flytende metall. Liquid Logo / Paper Shaders (paper-design/shaders).
import {
  ShaderMount, ShaderFitOptions, getShaderColorFromString,
  liquidMetalFragmentShader, toProcessedLiquidMetal,
} from '@paper-design/shaders';
import { stil } from './felles.js';

export default async function logo(sek) {
  stil('fx-logo-css', `
#kontakt{position:relative}
.fx-logo{position:absolute;right:max(4vw,calc((100vw - 1056px)/2));top:50%;width:min(400px,30vw);aspect-ratio:1807/934;transform:translateY(-58%);pointer-events:none;opacity:0;transition:opacity 1.4s ease}
.fx-logo.er-klar{opacity:1}
.fx-logo canvas{width:100%;height:100%;display:block}
@media (max-width:1199.98px){.fx-logo{width:30vw;right:3vw}}`);
  const boks = document.createElement('div');
  boks.className = 'fx-logo';
  boks.setAttribute('aria-hidden', 'true');
  sek.appendChild(boks);
  try {
    const kilde = new URL('../brand/vda-merke-creme.svg', import.meta.url).href;
    const { pngBlob } = await toProcessedLiquidMetal(kilde);
    const bilde = new Image();
    bilde.src = URL.createObjectURL(pngBlob);
    await bilde.decode();
    new ShaderMount(boks, liquidMetalFragmentShader, {
      u_image: bilde,
      u_isImage: true,
      u_shape: 0,
      u_colorBack: getShaderColorFromString('#00000000'),
      u_colorTint: getShaderColorFromString('#F1DDB0'),
      u_repetition: 2.2,
      u_softness: 0.12,
      u_shiftRed: 0.18,
      u_shiftBlue: 0.28,
      u_distortion: 0.07,
      u_contour: 0.45,
      u_angle: 70,
      u_fit: ShaderFitOptions.contain,
      u_scale: 1,
      u_rotation: 0,
      u_originX: 0.5, u_originY: 0.5,
      u_offsetX: 0, u_offsetY: 0,
      u_worldWidth: 0, u_worldHeight: 0,
    }, { alpha: true, premultipliedAlpha: true }, 0.6, 0, 1, 1600 * 900);
    requestAnimationFrame(() => boks.classList.add('er-klar'));
  } catch (e) {
    boks.remove();
  }
}
