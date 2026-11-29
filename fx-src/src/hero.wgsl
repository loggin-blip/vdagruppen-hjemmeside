// Messingtråder som flyter over kremflaten og viker for pekeren.
struct Params { time: f32, aspect: f32, px: f32, inn: f32, mouse: vec2f }
@group(0) @binding(0) var<uniform> params: Params;

fn bolge(x: f32, t: f32, k: f32) -> f32 {
  return sin(x * 1.7 + t * 0.21 + k * 2.3) * 0.050
       + sin(x * 3.9 - t * 0.13 + k * 5.1) * 0.018
       + sin(x * 0.8 + t * 0.07 + k) * 0.036;
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let x = uv.x * params.aspect;
  let mx = params.mouse.x * params.aspect;
  var a = 0.0;
  for (var i = 0; i < 6; i++) {
    let k = f32(i);
    let y0 = 0.10 + k * 0.155 + bolge(x, params.time, k);
    let d = vec2f(x - mx, y0 - params.mouse.y);
    let y = y0 + d.y * exp(-dot(d, d) * 14.0) * 0.55;
    let dist = abs(uv.y - y);
    let w = params.px * (1.1 + 0.5 * sin(k * 1.9));
    let linje = 1.0 - smoothstep(w * 0.5, w * 1.7, dist);
    let lys = pow(0.5 + 0.5 * sin(x * 2.1 - params.time * 0.45 + k * 1.3), 8.0);
    let styrke = 0.10 + 0.06 * sin(k * 2.7 + 1.0);
    a += linje * (styrke + 0.34 * lys) + exp(-dist * dist * 5200.0) * 0.07 * lys;
  }
  // ton ut mot bunnen så seksjonsskiftet blir rolig
  a = clamp(a, 0.0, 0.6) * (1.0 - smoothstep(0.78, 1.0, uv.y)) * params.inn;
  let messing = vec3f(0.690, 0.514, 0.255);
  return vec4f(messing * a, a);
}
