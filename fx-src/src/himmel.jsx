// Om oss: himmelen over Oslo akkurat nå. Volumetriske skyer og atmosfære fra
// takram-design-engineering/three-geospatial, tegnet med React Three Fiber.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { AerialPerspective, Atmosphere, Stars } from '@takram/three-atmosphere/r3f';
import { Clouds } from '@takram/three-clouds/r3f';
import { Ellipsoid, Geodetic, PointOfView, radians } from '@takram/three-geospatial';
import { EllipsoidMesh } from '@takram/three-geospatial/r3f';
import { Vector3 } from 'three';
import { stil, synlig } from './felles.js';

const fil = (n) => new URL('./himmel/' + n, import.meta.url).href;
const OSLO = new Geodetic(radians(10.7522), radians(59.9139), 0).toECEF();
const OPP = OSLO.clone().normalize();
const RETNING = 205; // kameraet ser sørvest, utover fjorden

// Sola står der den faktisk står over Oslo nå. ?fxtid=2026-06-21T05:00:00Z
// låser et annet tidspunkt, til testing.
const LAAST = Date.parse(new URLSearchParams(location.search).get('fxtid') || '');
const naa = () => (Number.isNaN(LAAST) ? new Date() : new Date(LAAST));

const TEKST = {
  nb: {
    morgenlys: 'Morgenlys over Oslo', dagslys: 'Dagslys over Oslo', kveldslys: 'Kveldslys over Oslo',
    morgen: 'Tidlig morgen over Oslo', kveld: 'Kveld over Oslo', natt: 'Natt over Oslo',
    under: 'Himmelen følger klokka i Oslo. Skyene tegnes live i nettleseren din.',
  },
  en: {
    morgenlys: 'Morning light over Oslo', dagslys: 'Daylight over Oslo', kveldslys: 'Evening light over Oslo',
    morgen: 'Early morning over Oslo', kveld: 'Evening over Oslo', natt: 'Night over Oslo',
    under: 'The sky follows the clock in Oslo. The clouds are rendered live in your browser.',
  },
  de: {
    morgenlys: 'Morgenlicht über Oslo', dagslys: 'Tageslicht über Oslo', kveldslys: 'Abendlicht über Oslo',
    morgen: 'Früher Morgen über Oslo', kveld: 'Abend über Oslo', natt: 'Nacht über Oslo',
    under: 'Der Himmel folgt der Uhrzeit in Oslo. Die Wolken werden live in Ihrem Browser berechnet.',
  },
};

const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: 'numeric', hourCycle: 'h23' });
// Navnet på lyset, ut fra solhøyden i grader og klokka i Oslo.
function lysnavn(hoyde, dato) {
  const t = +time.format(dato);
  if (hoyde <= -6) return t >= 23 || t < 5 ? 'natt' : t < 12 ? 'morgen' : 'kveld';
  if (hoyde < 4) return t < 13 ? 'morgenlys' : 'kveldslys';
  return t < 10 ? 'morgenlys' : t < 18 ? 'dagslys' : 'kveldslys';
}

// Eksponeringen åpner seg når sola synker, slik et kamera ville gjort.
const NATT = -4;
const flat = new Vector3();
const TRINN = [[-12, 40], [-4, 45], [0, 18], [15, 8]];
function eksponering(h) {
  if (h <= TRINN[0][0]) return TRINN[0][1];
  for (let i = 1; i < TRINN.length; i++) {
    const [h1, e1] = TRINN[i], [h0, e0] = TRINN[i - 1];
    if (h <= h1) return e0 + ((h - h0) / (h1 - h0)) * (e1 - e0);
  }
  return TRINN[TRINN.length - 1][1];
}

function Scene({ klar, lys }) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const atmos = useRef(null);
  const pov = useMemo(() => new PointOfView(16000, radians(RETNING), radians(-12)), []);
  const t0 = useRef(null), bilder = useRef(0);
  useFrame(({ clock }) => {
    if (t0.current == null) t0.current = clock.elapsedTime;
    // Kameraet glir sakte sidelengs. Skyene driver med vinden i tillegg.
    pov.heading = radians(RETNING + Math.sin((clock.elapsedTime - t0.current) * 0.02) * 9);
    pov.decompose(OSLO, camera.position, camera.quaternion, camera.up);
    const a = atmos.current;
    if (a) {
      const dato = naa();
      a.updateByDate(dato);
      const sol = a.sunDirection;
      const hoyde = Math.asin(Math.max(-1, Math.min(1, sol.dot(OPP)))) * 57.29578;
      // Under NATT grader finnes det ikke lys igjen i modellen, og bildet blir helt svart.
      // Da holdes sola igjen der, i samme himmelretning, så skyene fortsatt har form.
      // Skumringslyset er rødlig. Navyfargen om natta legges på i CSS, se .fx-himmel-natt.
      if (hoyde < NATT) {
        flat.copy(sol).addScaledVector(OPP, -sol.dot(OPP)).normalize();
        sol.copy(flat).multiplyScalar(Math.cos(radians(NATT))).addScaledVector(OPP, Math.sin(radians(NATT)));
      }
      gl.toneMappingExposure = eksponering(hoyde);
      lys(lysnavn(hoyde, dato), Math.max(0, Math.min(1, (-2 - hoyde) / 5)));
    }
    if (++bilder.current === 40) klar();
  });
  return (
    <Atmosphere ref={atmos} correctAltitude>
      <Stars data={fil('stars.bin')} />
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

function Himmel({ boks, fig, lys }) {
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
      <Scene klar={() => fig.classList.add('er-klar')} lys={lys} />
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
.fx-himmel-rute>div{height:100%}
.fx-himmel-rute canvas{display:block;filter:grayscale(var(--natt,0))}
.fx-himmel-rute .fx-himmel-natt{position:absolute;inset:0;background:#1d3d6b;mix-blend-mode:color;opacity:var(--natt,0);pointer-events:none}
.fx-himmel figcaption{display:flex;gap:.9em;align-items:baseline;margin-top:14px;font:400 13px/1.5 Inter,system-ui,sans-serif;color:var(--vda-dust,#6f6a5e)}
.fx-himmel figcaption b{font:400 11px/1.5 Inter,system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:var(--vda-messing,#8a5f1e)}`);
  const sprak = (document.documentElement.lang || 'nb').slice(0, 2);
  const tekst = TEKST[sprak] || TEKST.nb;
  const fig = document.createElement('figure');
  fig.className = 'fx-himmel';
  const boks = document.createElement('div');
  boks.className = 'fx-himmel-rute';
  boks.setAttribute('role', 'img');
  const cap = document.createElement('figcaption');
  const b = document.createElement('b');
  const s = document.createElement('span'); s.textContent = tekst.under;
  const rot = document.createElement('div');
  const natt = document.createElement('div');
  natt.className = 'fx-himmel-natt';
  boks.append(rot, natt);
  let vist = null, grad = null;
  const lys = (navn, n = 0) => {
    n = Math.round(n * 50) / 50;
    if (n !== grad) boks.style.setProperty('--natt', (grad = n));
    if (navn === vist) return;
    vist = navn;
    b.textContent = tekst[navn];
    boks.setAttribute('aria-label', tekst[navn]);
  };
  lys('dagslys');
  cap.append(b, s);
  fig.append(boks, cap);
  anker.after(fig);
  createRoot(rot).render(<Himmel boks={boks} fig={fig} lys={lys} />);
}
