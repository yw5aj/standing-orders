// The full-screen pass of the river world. Top to bottom: backdrop (one lookup), far river, current, flood veil, river at eye level, dam deck, sight and link.
import { FCOMMON } from './glsl.js';
import { FIRE, SKY } from './sky.js';
export const SPAN = [2.72, 1.36];
export const FIELD_FRAG = FCOMMON + /* glsl */`
uniform sampler2D uTerr, uGas, uSky, uFlow; uniform vec3 uCam; uniform float uLinkOn, uLevel, uRise; uniform vec2 uAim; uniform vec4 uRing; uniform vec3 uCity, uWheat; uniform float uFlood; in vec3 vD; in vec2 vS; out vec4 o;
${FIRE}
float stars(vec2 p, float dens, float sz){ vec2 i = floor(p); float h = hash21(i); if(h < dens) return 0.0; vec2 f = fract(p) - 0.5, j = vec2(fract(h*173.3), fract(h*571.7)) - 0.5; return smoothstep(sz, 0.0, length(f - j*0.6))*(0.25 + 0.75*fract(h*91.0)); }
#ifdef CITY
// Wheatport by day, from far above: rings and spokes round the field, roofs of every age, long shadows. h = height of the roof, 0 = street
vec4 roofs(vec2 g){ vec2 q = g - uCity.xy; float rho = length(q), th = atan(q.y, q.x)*0.159155, ring = floor(rho/0.70), n = floor(6.2832*(ring + 0.5)*0.70/1.05); vec2 f = vec2(fract(rho/0.70), fract(th*n + hash21(vec2(ring, 3.0)))), id = vec2(ring, floor(th*n + hash21(vec2(ring, 3.0)))); id.y = mod(id.y + n*4.0, n);
  float road = step(0.16, f.x)*step(0.10, f.y); road *= step(0.09, abs(fract(th*8.0 + 0.5) - 0.5)*rho*0.785); vec2 sub = floor(f*vec2(2.0,3.0)); float h = hash21(id*1.7 + sub*7.3 + 2.0); return vec4(road*(0.25 + 0.75*h), id + sub*0.31, h); }
vec3 city(vec2 g, float rho){ vec4 a = roofs(g); vec2 L = vec2(0.52,-0.42); float b = roofs(g + L*0.27).x, b2 = roofs(g + L*0.11).x, sh = max(step(a.x + 0.38, b), step(a.x + 0.14, b2)); float k = hash21(a.yz*3.1 + 1.0);
  vec3 roof = mix(vec3(0.34,0.27,0.20), vec3(0.42,0.36,0.29), a.w); roof = mix(roof, vec3(0.36,0.150,0.080), step(0.62, k)); roof = mix(roof, vec3(0.17,0.21,0.24), step(0.86, k)); float park = step(0.90, hash21(floor(a.yz) + 40.0)); roof = mix(roof, vec3(0.115,0.165,0.055)*(0.6 + texture(uGas, g*0.9).b), park);
  vec3 c = a.x > 0.0 ? roof*(0.80 + 0.35*a.x) : vec3(0.27,0.235,0.19); float walk = a.x > 0.0 ? 0.0 : step(0.93, hash21(floor(vec2(g.x*7.0 + uTime*0.35*sign(hash21(vec2(floor(g.y*7.0),2.0)) - 0.5), g.y*7.0)))); c = mix(c, vec3(0.62,0.50,0.34), walk*0.8);
  c *= mix(vec3(1.25,1.10,0.86), vec3(0.30,0.33,0.46), sh*(1.0 - 0.6*park)); return c*(0.82 + 0.36*texture(uGas, g*0.045).a); }
#endif
float path(float x){ return 27.0 + 9.5*sin(x*0.052 + 2.6) + 3.0*sin(x*0.121 + 0.7); }      // the great river's bed, in cells of its own layer
vec4 terr(vec2 p){ return texture(uTerr, (p + 4.0)/(uMap.xy + 8.0)); }
void main(){
  vec3 d = vD/-vD.y; vec2 g = uCam.xz + d.xz*uCam.y; float t = uTime, fl = uTide, px = fwidth(g.x) + 0.001;
  float inMap = step(0.0,g.x)*step(0.0,g.y)*step(g.x,uMap.x)*step(g.y,uMap.y);
  vec4 K = terr(g); float hi = (K.r - 0.5)*8.0, dry = (K.g - 0.5)*8.0, wet = (K.b - 0.5)*8.0, burn = smoothstep(0.18, 0.75, fl), dp = mix(dry, wet, burn);   // signed cells, inside > 0. wet = river with its fords under fire
  vec4 fg = texture(uFog, g/uMap.xy); float vis = fg.r;
#ifndef LITE
  { vec2 e = 1.3/uMap.xy; vis = 0.2*(vis + texture(uFog, g/uMap.xy + e).r + texture(uFog, g/uMap.xy - e).r + texture(uFog, g/uMap.xy + vec2(e.x,-e.y)).r + texture(uFog, g/uMap.xy + vec2(-e.x,e.y)).r); }   // sight ends softly
#endif
  vis = mix(0.75, vis, inMap);
#ifdef CITY
  vis = 0.70 + 0.30*vis;
#endif
  float wall = 0.0, wy = 0.0; if(hi < 0.0 && hi > -2.2) for(int i = 1; i <= 4; i++){ float k = float(i)*0.36, a = (terr(vec2(g.x, g.y - k)).r - 0.5)*8.0; if(a > 0.0 && wall < 0.5){ wall = 1.0; wy = k - min(a, 0.36); } }
  vec3 c = vec3(0.0);
  if(hi < 0.04 && wall < 0.5){
  // ---- infinity: one lookup, and stars where the sky is empty
  vec2 s = vec2(vS.x*uRes.x/uRes.y, vS.y)*0.5 - uAim*vec2(0.34,-0.26); vec3 sk = texture(uSky, s/vec2(${SPAN[0]},${SPAN[1]}) + 0.5).rgb; c = sk*sk*4.0; float empty = 1.0 - smoothstep(0.02, 0.06, c.r);
  if(empty > 0.0){ float st = stars(s*34.0, 0.80, 0.07);
#ifndef LITE
    st += 0.55*stars(s*71.0 + 9.0, 0.80, 0.10);
#endif
    c += empty*st*vec3(0.80,0.86,1.0); }

  // ---- the great river, thirteen cells below: dim, soft, blood red, so that nobody mistakes it for the one at eye level
#ifndef CURRENT
  vec2 far = uCam.xz + d.xz*(uCam.y + 13.0); float across = far.y - path(far.x), wide = mix(3.2, 5.6, fl);
  if(abs(across) < wide*1.5 + 6.0){ float mid = 1.0 - abs(across)/wide, n = texture(uGas, vec2(far.x*0.012 - t*0.012, across*0.055)).r, n2 = texture(uGas, vec2(far.x*0.006 - t*0.020*(0.6 + fl), across*0.110 + n*0.12)).a;
    float in1 = smoothstep(-0.25, 0.85, mid + (n - 0.5)*1.1); vec3 f = mix(vec3(0.045,0.004,0.004), vec3(0.34,0.040,0.012), smoothstep(0.25,0.85,n2*0.75 + mid*0.30)); c = mix(c, f*mix(0.40,0.80,fl), in1*0.92);
    c += vec3(0.060,0.007,0.003)*exp(-max(0.0, abs(across) - wide*0.5)*0.42)*mix(0.25, 0.8, fl); }
#endif
  vec4 F = texture(uFlow, (g + 4.0)/(uMap.xy + 8.0));            // along and across the stream, half width, speed of the current
#ifdef CURRENT
  // ---- the disc: the whole ground turns. Threads move at the true speed of the current; the faster, the longer, denser and hotter
  float sp = F.a; vec2 rp = (g - uRing.xy)*vec2(1.0, uRing.z); float rho = length(rp), th = atan(rp.y, rp.x)*0.159155, lod = clamp(log2(90.0*px), 0.0, 5.0), ringN = 0.5;
  if(sp > 0.02){ float on = smoothstep(0.02, 0.45, sp), om = uRing.w*sp/(6.2832*max(rho, 3.0)), p1 = fract(t*0.25), p2 = fract(t*0.25 + 0.5);                       // two lives cross-faded: any shear, no tearing
    float n1 = textureLod(uGas, vec2((th - om*(p1 - 0.5)*4.0)*2.0, rho*0.215), lod).r, n2 = textureLod(uGas, vec2((th - om*(p2 - 0.5)*4.0)*2.0 + 0.37, rho*0.215 + 0.5), lod).a;
    ringN = 0.5 + (mix(n1, n2, abs(p1*2.0 - 1.0)) - 0.5)*1.5; float q = clamp(sp/2.3, 0.0, 1.0); c = mix(c, vec3(0.030,0.0035,0.0020)*(0.7 + 1.8*q), 0.62*on); c += on*mix(vec3(0.30,0.034,0.011), vec3(1.15,0.30,0.055), q)*smoothstep(mix(0.58,0.42,q), 0.98, ringN)*mix(0.42, 0.72, q); }
#endif

  // ---- the plane: the flood lays thin bright threads over low ground
  vec4 G = texture(uGas, vec2(g.x*0.020 - t*0.020, g.y*0.050));
#ifndef CURRENT
  float front = uLevel*1.18 - K.a + (G.a - 0.5)*0.10, cover = smoothstep(0.0, 0.10, front)*inMap*(1.0 - smoothstep(-0.15, 0.05, hi));
  if(cover > 0.003){ float v2 = texture(uGas, vec2(g.x*0.011 - t*0.034, g.y*0.170 + G.r*0.30)).a;
    float w = smoothstep(0.56, 0.86, v2)*smoothstep(0.30,0.62,G.r), lead = (1.0 - smoothstep(0.010, 0.060, front + (G.r - 0.5)*0.05))*smoothstep(0.40, 0.62, v2)*smoothstep(0.02,0.25,abs(uRise));
    c += cover*(vec3(0.011,0.0016,0.0010) + vec3(0.62,0.115,0.020)*w*0.50 + vec3(1.3,0.42,0.09)*lead*0.55); }
#endif
  // ---- a dry ford: a dark causeway of cooled slag, embers in its low places, lamps along both sides. The flood closes over it from its ends
  if(wet > 0.0 && dry < 0.0 && burn < 1.0){ float sl = texture(uGas, g*0.13).r*0.6 + texture(uGas, g*0.31).b*0.4, edge = abs(dry + 0.45); vec3 bed = vec3(0.050,0.046,0.056)*(0.55 + 0.9*sl) + vec3(0.55,0.085,0.018)*smoothstep(0.62, 0.24, sl)*(0.16 + 3.0*fl); c = mix(c, bed, smoothstep(-0.02, 0.10, wet)*0.94*(1.0 - burn));
    float lamp = smoothstep(0.17, 0.06, length(vec2((fract(F.g) - 0.5), edge*1.1))); c += (lamp*vec3(0.9,1.1,1.5) + smoothstep(0.9, 0.0, edge)*vec3(0.030,0.040,0.062))*(1.0 - burn); }
  // ---- tongues of the river at eye level: nobody but light craft crosses these. Bright core, threads along the flow, feathered lip, dark moat outside
  float dd = dp + (G.b - 0.5)*0.9 + mix(-0.38, 0.30, fl);
#ifdef CURRENT
  dd = dp + (G.b - 0.5)*0.5 + 0.15; float fk = 0.75;
#else
  float fk = fl;
#endif
  if(dd > -1.8){ c *= 1.0 - 0.62*smoothstep(-1.6, -0.25, dd);
    if(dd > -0.35){ float mid = clamp(dd/(F.b + 0.35), 0.0, 1.0);
#ifdef CURRENT
      float n = ringN;
#else
      float n = stream(vec2(F.r*1.5, F.g*1.25), t*mix(0.8, 1.5, fk), mid);
#endif
      float h = mix(0.24, 0.44, fk) + 0.22*mid + (n - 0.5)*mix(0.50, 0.62, fk), al = smoothstep(-0.30, 0.50, dd + (n - 0.5)*0.90); c = mix(c, ember(h)*mix(0.50, 0.62, fk), al*mix(0.82, 0.96, fk)); }
    c += exp(-abs(dd - 0.02)*mix(11.0,8.0,fk))*vec3(1.7,0.80,0.26)*mix(0.30,0.62,fk) + vec3(0.30,0.050,0.010)*exp(-max(0.0,-dd)*3.4)*step(dd,0.0)*(0.25 + 0.55*fk); }
  }

#ifdef CITY
  float rho = length(g - uCity.xy);
  if(hi < 0.04 && rho < uCity.z + 1.6){ float e = uCity.z - rho, south = smoothstep(-0.2, 0.6, (g.y - uCity.y)/uCity.z); if(e > 0.0){ c = city(g, rho)*smoothstep(0.0, 0.10, e); c = mix(c, vec3(0.70,0.62,0.50), 1.0 - smoothstep(0.10, 0.16, abs(e - 0.25))); }
    else { vec2 wq = vec2(atan(g.y - uCity.y, g.x - uCity.x)*uCity.z*6.0, -e*6.0); c = mix(c, vec3(0.030,0.024,0.022) + step(0.80, hash21(floor(wq)))*vec3(0.55,0.34,0.13)*step(0.3, fract(wq.x))*step(0.35, fract(wq.y)), step(-e, 1.5*south)); } }
#endif
  // ---- the crest of the dam from very far above: ribs, sunken channels that carry plasma, towns along the rim with their traffic
  if(hi > -0.03){
    vec4 A = texture(uGas, g*0.021 + 0.2); float grime = texture(uGas, g*0.13).b, bay = floor(g.x/6.0), inb = g.x - bay*6.0; vec3 deck = vec3(0.0125,0.0120,0.0160)*(0.55 + 0.9*A.r)*(0.75 + 0.5*grime);
    vec2 pq = vec2(inb*0.9, g.y*0.55 + hash21(vec2(bay, 3.0))*7.0), pf = abs(fract(pq) - 0.5); float pl = hash21(floor(pq) + bay*17.0); deck *= (0.80 + 0.55*pl*pl)*(1.0 - 0.35*max(smoothstep(0.5 - px*0.9, 0.5, pf.x), smoothstep(0.5 - px*0.55, 0.5, pf.y)));
    float rb = min(inb, 6.0 - inb), rs = inb < 3.0 ? 1.0 : 0.0, ridge = 1.0 - smoothstep(0.16, 0.16 + px, rb); vec3 lit = deck*(LKEY*0.60 + LGI*0.55);
    lit = mix(lit, vec3(0.024,0.023,0.030)*(LKEY*0.75*(1.0 - rs) + LGI*0.75*rs + 0.25), ridge); lit *= 1.0 - 0.55*smoothstep(0.62,0.17,rb)*(1.0 - ridge);      // great ribs, each side lit by its own star
    lit *= 1.0 - 0.22*smoothstep(0.42, 0.46, abs(fract(inb) - 0.5))*(1.0 - ridge);
    // channels: one follows the rim, others cross the deck between ribs
    float row = floor(g.y/9.0), on = step(0.45, hash21(vec2(row, floor(bay/2.0) + 4.0))), ch = min(abs(hi - 1.55), abs(g.y - (row + 0.5)*9.0) + 9.0*(1.0 - on) + smoothstep(1.75, 1.45, hi)*9.0);
    float bed = 1.0 - smoothstep(0.15, 0.15 + px, ch); if(ch < 1.6){ float gas = texture(uGas, vec2((g.x + g.y)*0.05 - t*0.10, ch*0.6)).r; lit = mix(lit, ember(0.22 + 0.42*gas + 0.10*fl)*0.42*(1.0 - ch*3.0) + 0.004, bed*(1.0 - ridge*0.9)); lit += vec3(0.070,0.013,0.003)*exp(-ch*3.6)*(0.55 + 0.6*fl)*(1.0 - bed)*(1.0 - ridge); }
    // towns: dense at the rim, thinning inward
    float dens = smoothstep(1.35, 0.25, hi)*0.75 + smoothstep(0.60, 0.80, texture(uGas, g*0.047 + 0.6).a)*0.30; vec2 tb = g*vec2(4.2,5.6), ti = floor(tb), tf = fract(tb); float th = hash21(ti + 2.0);
    if(th < dens){ float b0 = step(0.10, tf.x)*step(0.14, tf.y); vec3 roof = vec3(0.030,0.029,0.036)*(0.5 + th*1.6/max(dens,0.1)); lit = mix(lit*0.55, roof*(LKEY*0.55 + LGI*0.45*step(tf.x,0.35)), b0); vec2 wq = tb*3.0, wf = abs(fract(wq) - 0.5); float wh = hash21(floor(wq) + 9.0); lit += b0*step(0.80, wh)*smoothstep(0.46,0.20,max(wf.x,wf.y))*mix(vec3(1.25,0.66,0.22), vec3(0.6,0.85,1.3), step(0.955,wh))*(0.35 + 0.5*fract(wh*37.0)); }
#ifndef LITE
    // traffic: beads along the rim road and up the ribs
    float al = (g.x + g.y)*2.7 - t*0.9; lit += step(0.80, hash21(vec2(floor(al), 5.0)))*smoothstep(0.5,0.15,abs(fract(al) - 0.5))*(1.0 - smoothstep(0.03, 0.03 + px, abs(hi - 0.98)))*vec3(0.90,0.70,0.45);
    float a2 = g.y*2.2 + (rs*2.0 - 1.0)*t*1.1; lit += step(0.86, hash21(vec2(floor(a2), bay*2.0 + rs)))*smoothstep(0.5,0.1,abs(fract(a2) - 0.5))*(1.0 - smoothstep(0.025, 0.025 + px, abs(rb - 0.24)))*mix(vec3(0.66,0.19,0.08), vec3(0.50,0.55,0.66), rs);
#endif
    if(hi < 0.4){ vec2 gr = vec2(terr(g + vec2(0.3,0.0)).r, terr(g + vec2(0.0,0.3)).r) - K.r, nn = -gr/(length(gr) + 0.002);
      lit += (1.0 - smoothstep(0.045, 0.045 + px*1.3, abs(hi - 0.05)))*(LKEY*0.40*max(0.0, dot(nn, vec2(0.77,-0.63))) + LGI*0.70*max(0.0, dot(nn, vec2(-0.78,-0.62))) + vec3(0.040,0.016,0.009)); }
#ifdef CITY
    lit = mix(vec3(0.30,0.26,0.205), vec3(0.24,0.20,0.155), step(0.5, fract(length(g - uCity.xy)*0.8)))*(0.85 + 0.3*grime)*vec3(1.2,1.07,0.86);
    { vec2 w = g - uWheat.xy; float wr = length(w), ed = uWheat.z - wr; if(ed > -0.30){ float wind = texture(uGas, g*vec2(0.050,0.085) - t*vec2(0.055,0.018)).r, tuft = texture(uGas, g*0.95).b*0.6 + texture(uGas, g*2.3 + 0.3).b*0.5, rows = 0.5 + 0.5*sin((w.x*0.8 + w.y*0.6)*13.0 + (wind - 0.5)*7.0);     // the wheat, with the wind going over it
      vec3 wh = mix(vec3(0.15,0.075,0.008), vec3(0.95,0.52,0.055), clamp(smoothstep(0.30,0.80,tuft)*0.50 + smoothstep(0.38,0.66,wind)*0.50 + rows*0.26 - 0.10, 0.0, 1.0)); wh = mix(wh, vec3(0.36,0.29,0.19), max(1.0 - smoothstep(0.10, 0.16, abs(w.x*0.8 + w.y*0.6)), 1.0 - smoothstep(0.08, 0.14, abs(w.x*0.6 - w.y*0.8)))); wh *= 1.0 - 0.45*smoothstep(0.55, 0.0, ed)*step(0.0, dot(w, vec2(0.5,-0.5))); lit = mix(vec3(0.60,0.53,0.43), wh, smoothstep(-0.02, 0.03, ed)); } }
#endif
    c = mix(c, lit, smoothstep(-0.03, 0.03, hi)); }
  else if(wall > 0.5){ float k = wy/1.44; vec2 wq = vec2(g.x*9.0, wy*10.0), wf = fract(wq); float hh = hash21(floor(wq)), rib = smoothstep(0.40,0.5,abs(fract(g.x/1.5) - 0.5));
    c = vec3(0.013,0.011,0.015)*(1.3 - 0.7*rib) + vec3(0.40,0.075,0.016)*k*k*(0.25 + 0.65*fl)*(1.0 - 0.5*rib) + step(0.86,hh)*step(0.35,wf.x)*step(0.40,wf.y)*vec3(1.4,0.75,0.26)*0.7*(1.0 - k)*(1.0 - rib); }

#ifdef CITY
  { vec2 sun = vS - vec2(1.05, 1.10); c += vec3(0.42,0.33,0.20)*exp(-dot(sun,sun)*1.1) + vec3(0.050,0.036,0.020); }    // the day itself: the dwarf is up
#endif
  // ---- sight, link, borders
  c += vec3(0.10,0.045,0.02)*dynLight(vec3(g.x, 0.0, g.y), vec3(0.0,1.0,0.0))*(0.35 + smoothstep(-0.03,0.03,hi));
#ifdef FLOOD
  // ---- the great flood: everything west of uFlood is river now, and the ground before it already glows
  { float nz = texture(uGas, vec2(g.y*0.060, t*0.035)).r - 0.5, fd = uFlood + nz*3.2 - g.x; if(fd > -16.0 && g.x > -14.0){
      c += vec3(0.62,0.105,0.018)*exp(min(fd, 0.0)*0.36)*(0.75 + 0.25*sin(t*7.0 + g.y)) *step(fd, 0.0); c *= 1.0 + 0.8*exp(min(fd,0.0)*0.8)*step(fd,0.0);
      if(fd > 0.0){ float n = stream(vec2(g.x*2.0, g.y*1.5), t*4.2, 0.9), roll = texture(uGas, vec2(g.x*0.060 - t*0.16, g.y*0.022)).r; c = ember(0.34 + (n - 0.5)*0.85 + (roll - 0.5)*0.95 + 0.42*exp(-fd*0.45)) * mix(0.62, 0.95, exp(-fd*0.30)); vis = 1.0; } } }
#endif
  float gy = dot(c, vec3(0.35,0.45,0.2)); c = mix(vec3(gy)*vec3(0.75,0.72,1.00), c, 0.68 + 0.32*vis)*(DARK + (1.0 - DARK)*vis);
  if(uLinkOn > 0.0){ float f = (fg.g - 0.5)*32.0, aa = 0.05 + fwidth(f), ed = 1.0 - smoothstep(0.05, 0.05 + aa, abs(f) - 0.05), dash = step(0.32, fract((g.x + g.y)*0.42 - t*0.25)), inner = smoothstep(0.0,0.2,f)*(1.0 - smoothstep(0.0,2.4,f));
    c *= 1.0 - inMap*uLinkOn*(1.0 - smoothstep(-0.3,0.2,f))*0.42; c += inMap*uLinkOn*vec3(0.42,0.78,1.0)*(ed*(0.35 + 0.65*dash) + inner*0.10); }
  float od = max(max(-g.x, g.x - uMap.x), max(-g.y, g.y - uMap.y)); c += vec3(0.16,0.20,0.30)*(1.0 - smoothstep(0.03, 0.03 + px*1.5, abs(od)))*step(0.55, fract((g.x + g.y)*0.5))*0.6; c *= 1.0 - 0.35*smoothstep(0.0, 3.0, od);
  o = vec4(grade(c), 1.0);
}`;
/** The backdrop at small size: drawn once every few frames, sampled once per pixel in play. sqrt-coded, dithered. */
export const SKY_FRAG = FCOMMON + `
#ifndef GIANTR
#define GIANTR 1.42
#endif
uniform sampler2D uGas; in vec2 vS; out vec4 o;\n${SKY}
void main(){ vec2 s = vS*vec2(${SPAN[0] / 2},${SPAN[1] / 2}); float t = uTime; vec3 c = vec3(0.0036,0.0032,0.0075); float n = texture(uGas, s*0.21 + 0.17).r*0.6 + texture(uGas, s*0.55 + 0.55).a*0.4;
  c += vec3(0.013,0.0036,0.0080)*smoothstep(0.45,0.80,n) + vec3(0.002,0.0055,0.015)*smoothstep(0.55,0.25,n); c = giantFar(s - vec2(-1.30, 1.31), GIANTR*(1.0 + 0.018*uTide), t*3.0, c); c += dwarf(s - vec2(0.80, 0.335), t);
  o = vec4(sqrt(clamp(c*0.25, 0.0, 1.0)) + (hash21(gl_FragCoord.xy) - 0.5)/255.0, 1.0); }`;
