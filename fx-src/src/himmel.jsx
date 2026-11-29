// Om oss: morgenlys over Oslo. Volumetriske skyer og atmosfære fra
// takram-design-engineering/three-geospatial, tegnet med React Three Fiber.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { AerialPerspective, Atmosphere } from '@takram/three-atmosphere/r3f';
import { Clouds } from '@takram/three-clouds/r3f';
import { Ellipsoid, Geodetic, PointOfView, radians } from '@takram/three-geospatial';
import { EllipsoidMesh } from '@takram/three-geospatial/r3f';
import { stil, synlig } from './felles.js';

const fil = (n) => new URL('./himmel/' + n, import.meta.url).href;
const OSLO = new Geodetic(radians(10.7522), radians(59.9139), 0).toECEF();
// Fast tidspunkt: 21. juni kl. 07.00 i Oslo. Sola står lavt i øst.
const DATO = new Date('2026-06-21T05:00:00Z');
const RETNING = 205; // kameraet ser sørvest, utover fjorden

const TEKST = {
  nb: ['Morgenlys over Oslo', 'Skyene tegnes live i nettleseren din.'],
  en: ['Morning light over Oslo', 'The clouds are rendered live in your browser.'],
  de: ['Morgenlicht über Oslo', 'Die Wolken werden live in Ihrem Browser berechnet.'],
};

function Scene({ klar }) {
  const camera = useThree((s) => s.camera);
  const atmos = useRef(null);
  const pov = useMemo(() => new PointOfView(16000, radians(RETNING), radians(-12)), []);
  const t0 = useRef(null), bilder = useRef(0);
  useFrame(({ clock }) => {
    if (t0.current == null) t0.current = clock.elapsedTime;
    // Kameraet glir sakte sidelengs. Skyene driver med vinden i tillegg.
    pov.heading = radians(RETNING + Math.sin((clock.elapsedTime - t0.current) * 0.02) * 9);
    pov.decompose(OSLO, camera.position, camera.quaternion, camera.up);
    atmos.current?.updateByDate(DATO);
    if (++bilder.current === 40) klar();
  });
  return (
    <Atmosphere ref={atmos} correctAltitude>
      <EllipsoidMesh args={[Ellipsoid.WGS84.radii, 360, 180]}>
        <meshBasicMaterial color="#39473f" />
      </EllipsoidMesh>
      <EffectComposer multisampling={0} enableNormalPass>
        <Clouds
          qualityPreset="medium"
          coverage={0.42}
          localWeatherTexture={fil('local_weather.png')}
          shapeTexture={fil('shape.bin')}
          shapeDetailTexture={fil('shape_detail.bin')}
          turbulenceTexture={fil('turbulence.png')}
          stbnTexture={fil('stbn.bin')}
          localWeatherVelocity={[0.0006, 0]}
        />
        <AerialPerspective sky sunLight skyLight />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    </Atmosphere>
  );
}

function Himmel({ boks, fig }) {
  const [paa, settPaa] = useState(true);
  useEffect(() => synlig(boks, settPaa), [boks]);
  return (
    <Canvas
      frameloop={paa ? 'always' : 'never'}
      dpr={1}
      gl={{ depth: false, antialias: false, powerPreference: 'high-performance' }}
      camera={{ fov: 38, near: 10, far: 1e7 }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 8;
        gl.domElement.addEventListener('webglcontextlost', () => fig.remove());
      }}
    >
      <Scene klar={() => fig.classList.add('er-klar')} />
    </Canvas>
  );
}

export default function himmel(anker) {
  const prove = document.createElement('canvas').getContext('webgl2');
  if (!prove || !prove.getExtension('EXT_color_buffer_float')) return;
  prove.getExtension('WEBGL_lose_context')?.loseContext();

  stil('fx-himmel-css', `
.fx-himmel{margin:clamp(40px,5vw,72px) 0 0;opacity:0;max-height:0;overflow:hidden;transition:opacity 1.6s ease,max-height 1s ease}
.fx-himmel.er-klar{opacity:1;max-height:640px}
.fx-himmel-rute{position:relative;height:clamp(300px,30vw,440px);background:#14273F;overflow:hidden}
.fx-himmel-rute canvas{display:block}
.fx-himmel figcaption{display:flex;gap:.9em;align-items:baseline;margin-top:14px;font:400 13px/1.5 Inter,system-ui,sans-serif;color:var(--vda-dust,#6f6a5e)}
.fx-himmel figcaption b{font:400 11px/1.5 Inter,system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:var(--vda-messing,#8a5f1e)}`);
  const sprak = (document.documentElement.lang || 'nb').slice(0, 2);
  const [tittel, under] = TEKST[sprak] || TEKST.nb;
  const fig = document.createElement('figure');
  fig.className = 'fx-himmel';
  const boks = document.createElement('div');
  boks.className = 'fx-himmel-rute';
  boks.setAttribute('role', 'img');
  boks.setAttribute('aria-label', tittel);
  const cap = document.createElement('figcaption');
  const b = document.createElement('b'); b.textContent = tittel;
  const s = document.createElement('span'); s.textContent = under;
  cap.append(b, s);
  fig.append(boks, cap);
  anker.after(fig);
  createRoot(boks).render(<Himmel boks={boks} fig={fig} />);
}
