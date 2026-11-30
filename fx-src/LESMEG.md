# Effektene på forsiden

Kildekoden til de fire effektene som ligger i `assets/fx/`. Siden virker uten dem.

| Fil | Hvor | Bibliotek |
| --- | --- | --- |
| `src/hero.js` + `hero.wgsl` | Messingtrådene i toppen | vgpu (WebGPU) |
| `src/blekk.js` | Blekket i navy-seksjonen | Metoden fra WebGL Fluid Simulation |
| `src/himmel.jsx` | Skyene i Om oss | three-geospatial + React Three Fiber |
| `src/logo.js` | VDA-merket ved kontakt | Liquid Logo fra Paper Shaders |
| `src/laster.js` | Bestemmer om og når noe lastes | |

Bygg på nytt etter endringer:

    npm install
    npm run bygg

`stbn.bin` er støyteksturen skyene trenger. Den følger ikke med npm-pakken og er hentet fra
three-geospatial på GitHub (`packages/core/assets/stbn.bin`).

Himmelen følger sola over Oslo i sanntid: lyst om dagen, rødlig ved solnedgang, mørk og navy om
kvelden og natta. Legg `?fxtid=2026-06-21T05:00:00Z` på adressen for å se et annet tidspunkt.

Effektene lastes bare på PC med mus, etter at siden er ferdig lastet. De er av på mobil,
ved «reduser bevegelse» og ved datasparing. Alle bibliotekene har MIT-lisens.
