// Shared shader chunks. Everything is lit by hand: one key light (Sirius A), sky and ice bounce,
// up to four short-lived dynamic lights, then one grading function. No render targets, no shadow maps.
export const COMMON = /* glsl */`
precision highp float;
precision highp sampler2D;
uniform float uTime;
uniform vec3 uSun;
uniform vec4 uL[4];
uniform vec3 uLC[4];
uniform vec4 uMap;      // w, h, margin, height texels per cell
uniform vec2 uRes;      // drawing buffer px
uniform float uExpo;
uniform sampler2D uHeight;
uniform sampler2D uFog; // r visibility, g link distance field, b unused
uniform float uWaterY;
uniform float uTide;    // 0 ebb .. 1 flood (animated)
uniform vec3 uKeyC, uGi, uGiC, uUnder, uAmb; // key light colour; second star: direction, colour; glow from below; fill
uniform vec4 uDawn;     // a line of daylight crossing the scene: direction, offset (-1e4 = off)
uniform vec3 uFall;     // x: where debris stops (-99 = ground texture), y: gravity, z: 1 = bodies break up and fall

vec2 bakeUV(vec2 p){ return (p + uMap.z) / (uMap.xy + 2.0*uMap.z); }
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
vec3 dynLight(vec3 p, vec3 n){
  vec3 s = vec3(0.0);
  for(int i=0;i<4;i++){
    if(uL[i].w <= 0.0) continue;
    vec3 d = uL[i].xyz - p; float r = length(d); float a = max(0.0, 1.0 - r/uL[i].w);
    s += uLC[i] * a*a * (0.35 + 0.65*max(0.0, dot(n, d/max(r,0.001))));
  }
  return s;
}
#ifdef FRAG
vec3 grade(vec3 c){
  c *= uExpo;
  c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
  c = pow(clamp(c,0.0,1.0), vec3(1.0/2.2));
  vec2 q = gl_FragCoord.xy/uRes - 0.5;
  return c * (1.0 - 0.42*smoothstep(0.32, 0.78, length(q*vec2(1.0,0.9))));
}
#endif
`;
export const FCOMMON = '#define FRAG\n' + COMMON;

// ---- instanced models (units, structures, props, miners) ------------------------------------
export const MODEL_VERT = COMMON + /* glsl */`
in vec3 position; in vec3 normal;
in vec3 aCol; in vec4 aMat;    // team mask, emissive, gloss (+2 = lit windows), part id
in vec4 aAnim;                 // pivot xyz, type + phase
in vec4 iPos;                  // x y z yaw
in vec4 iState;                // gait distance, speed 0..1, attack 0..1, dead 0..1
in vec4 iMisc;                 // team index, flash, scale, open/build
in vec4 iMore;                 // burn, seed, tilt, dim
uniform mat4 viewMatrix, projectionMatrix;
uniform vec4 uMotion;          // bob amplitude, bob frequency, stomp, hover
uniform vec3 uTeam[8];
uniform float uStruct, uPulse;
out vec3 vP; out vec3 vN; out vec3 vC; out vec3 vM; out vec3 vTeam; out vec4 vX; out vec3 vL;

mat2 R(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }

void main(){
  vec3 p = position, n = normal;
  float ty = floor(aAnim.w + 0.001), ph = fract(aAnim.w + 0.001) * 6.2832;
  vec3 pv = aAnim.xyz;
  float gait = iState.x, spd = iState.y, atk = iState.z, dead = iState.w, seed = iMore.y;
  float t = uTime + seed*17.0;
  float alive = 1.0 - smoothstep(0.0, 0.35, dead);
  float em = aMat.y;
  if(ty == 1.0){            // leg
    float a = sin(gait*5.2 + ph) * 0.62 * spd * alive; mat2 m = R(a);
    p.xy = m*(p.xy - pv.xy) + pv.xy; n.xy = m*n.xy;
    p.y += max(0.0, cos(gait*5.2 + ph)) * 0.10 * spd * alive;
  } else if(ty == 2.0){     // spin about up
    mat2 m = R(t*(1.6 + atk*6.0)*alive + ph); p.xz = m*(p.xz - pv.xz) + pv.xz; n.xz = m*n.xz;
  } else if(ty == 3.0){     // wheel
    mat2 m = R(-gait*1.9); p.xy = m*(p.xy - pv.xy) + pv.xy; n.xy = m*n.xy;
  } else if(ty == 4.0){     // recoil
    p.x -= atk*0.32;
  } else if(ty == 5.0){     // sway, grows away from pivot
    float d = length(p - pv); float w = d*d;
    p.z += sin(t*2.6 + ph + d*2.2) * 0.20 * w; p.x -= spd*0.28*w + cos(t*2.1 + ph)*0.09*w;
  } else if(ty == 6.0){     // hinge (opens with iMisc.w)
    float a = iMisc.w * (ph > 3.0 ? -0.25 : 0.95) + sin(t*2.0)*0.03; mat2 m = R(a);
    p.xy = m*(p.xy - pv.xy) + pv.xy; n.xy = m*n.xy;
  } else if(ty == 7.0){     // pendulum
    float a = sin(t*2.4)*(0.13 + 0.12*spd) + sin(atk*9.0)*atk*0.8; mat2 m = R(a);
    p.xy = m*(p.xy - pv.xy) + pv.xy; n.xy = m*n.xy;
  } else if(ty == 8.0){     // flame
    float k = 0.72 + 0.28*sin(t*17.0 + ph) + 0.16*sin(t*29.0 + ph*2.0) + spd*0.35;
    p = pv + (p - pv)*vec3(0.55 + 0.45*k, k, 0.9);
  } else if(ty == 9.0){     // free bob
    p.y += sin(t*2.2 + ph)*0.09;
  } else if(ty == 10.0){    // pump: down on attack
    p.y += (1.0 - uStruct)*(-atk*0.42) + uStruct*(sin(t*1.7 + ph)*0.5 + 0.5)*0.55*alive;
  } else if(ty == 11.0){    // saw: spin about lateral axis
    mat2 m = R(-t*9.0*alive); p.xy = m*(p.xy - pv.xy) + pv.xy; n.xy = m*n.xy;
  } else if(ty == 12.0){    // lateral oar
    float s = sign(pv.z); float a = s*(sin(t*(3.0 + spd*7.0) + ph)*0.34 - 0.1); mat2 m = R(a);
    p.zy = m*(p.zy - pv.zy) + pv.zy; n.zy = m*n.zy;
  } else if(ty == 13.0){    // slow gyro about forward axis
    mat2 m = R(t*(0.9 + atk*7.0 + spd*3.0)*alive + ph); p.zy = m*(p.zy - pv.zy) + pv.zy; n.zy = m*n.zy;
  } else if(ty == 14.0){    // door leaf slides sideways with open
    p.z += sign(pv.z)*iMisc.w*1.15;
  } else if(ty == 15.0){    // blinking lamp
    em *= 0.35 + 0.65*step(0.5, fract(t*0.7 + ph/6.2832));
  } else if(ty == 16.0){    // plate that falls off as the body is hurt
    if(iMisc.w > ph/6.2832) p = pv;
  } else if(ty == 17.0){    // silk: spreads and fills at flood, furls to its spar at ebb. pivot = foot of the spar
    float f = uTide, d = length(p.zy - pv.zy), b = mix(0.34, 1.0, f);
    p.z = pv.z + (p.z - pv.z)*b; p.y = pv.y + (p.y - pv.y)*mix(0.72, 1.0, f);
    p.x = pv.x + (p.x - pv.x)*mix(0.55, 1.12, f) + sin(t*2.3 + ph + p.z*3.0 + p.y*2.0)*0.05*d*(0.4 + f);
  } else if(ty == 18.0){    // silk wing lying flat: folds back along the keel at ebb
    float f = uTide, d = abs(p.z - pv.z), b = mix(0.40, 1.0, f); float s = sign(p.z - pv.z);
    p.z = pv.z + s*d*b; p.x -= d*(1.0 - b)*0.9; p.y += sin(t*(2.0 + spd*3.0) - d*2.2)*0.13*d*(0.35 + f) + d*d*0.16*f;
  } else if(ty == 19.0){    // heart: a drop of sea that beats
    float b = 1.0 + 0.09*sin(t*3.1 + ph) + atk*0.35; p = pv + (p - pv)*b; em *= 0.85 + 0.25*sin(t*3.1 + ph) + atk;
  }
  if(uStruct < 0.5){
    float isLeg = ty == 1.0 || ty == 3.0 ? 0.0 : 1.0;
    float br = uPulse*sin(uTime*2.1 + seed*0.9);                  // the squad breathes as one
    p.y *= 1.0 + br; p.xz *= 1.0 - br*0.45; p.x += uPulse*3.2*sin(gait*2.6)*spd*alive;
    float bob = sin(t*uMotion.y + p.x*0.6)*uMotion.x;
    bob += abs(sin(gait*5.2))*uMotion.z*spd;
    p.y += (bob*isLeg + uMotion.w)*alive;
    p.x += p.y*0.10*spd*isLeg;                                   // lean into the run
    float roll = sin(gait*5.2)*uMotion.z*0.55*spd*isLeg;         // stomp roll
    p.zy = R(roll)*p.zy; n.zy = R(roll)*n.zy;
    p.xy = R(iMore.z)*p.xy; n.xy = R(iMore.z)*n.xy;
    if(dead > 0.0 && uFall.z > 0.5){ // comes apart, piece by piece, and the river takes it
      float h = aMat.w, h2 = fract(h*7.31), h3 = fract(h*13.7); float k = dead*(2.0 - dead);
      mat2 m = R((h - 0.5)*5.0*dead); p.xy = m*p.xy; n.xy = m*n.xy; m = R((h2 - 0.5)*4.0*dead); p.zy = m*p.zy; n.zy = m*n.zy;
      p += (vec3(h, h3*0.7, h2) - vec3(0.5, 0.25, 0.5))*k*1.7; p *= 1.0 - 0.35*dead; p.y -= dead*dead*(6.0 + 3.0*h3); }
    else if(dead > 0.0){ float k = smoothstep(0.0, 0.45, dead);
      mat2 m = R(k*1.35*(seed > 0.5 ? 1.0 : -1.0)); p.zy = m*p.zy; n.zy = m*n.zy;
      p.y -= smoothstep(0.5, 1.0, dead)*1.1; }
  } else {
    float b = iMisc.w; if(uStruct > 1.5){ p.y = mix(-0.4, p.y, smoothstep(0.0, 1.0, b)); }
    if(dead > 0.0){ p.y *= 1.0 - 0.82*smoothstep(0.0,1.0,dead); p.xz *= 1.0 + 0.12*dead; }
  }
  p *= iMisc.z;
  mat2 y = R(iPos.w); p.xz = y*p.xz; n.xz = y*n.xz;
  vec3 w = p + iPos.xyz;
  vP = w; vL = position; vN = n; vC = aCol; vM = vec3(aMat.x, em, aMat.z - (uStruct < 0.5 && iMisc.z < 1.0 && aMat.z > 1.5 ? 2.0 : 0.0));
  vTeam = uTeam[int(iMisc.x + 0.5)];
  vX = vec4(iMisc.y, max(iMore.x, smoothstep(0.1,0.5,dead)*0.8), iMore.w, position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

export const MODEL_FRAG = FCOMMON + /* glsl */`
uniform vec3 uCam; uniform float uWin, uStruct01;
in vec3 vP; in vec3 vN; in vec3 vC; in vec3 vM; in vec3 vTeam; in vec4 vX; in vec3 vL;
out vec4 o;
void main(){
  vec3 n = normalize(vN), v = normalize(uCam - vP);
  vec3 alb = mix(vC, vTeam*(0.25 + 0.75*vC), vM.x);
  float burn = vX.y, win = step(1.5, vM.z), gl = vM.z - 2.0*win;
  vec2 pl = abs(n.y) > 0.7 ? vL.xz : vec2(vL.x + vL.z*1.7, vL.y);                       // plate and window grid, in the body's own space
  alb *= 0.80 + 0.40*hash21(floor(pl*vec2(5.0,7.0) + 31.0));
  alb = mix(alb, vec3(0.012,0.011,0.012), burn*0.8);
  float dawn = uDawn.w > -1e3 ? smoothstep(0.35, -0.35, dot(vP, uDawn.xyz) - uDawn.w) : 1.0; float key = max(0.0, dot(n, uSun))*dawn, gi = max(0.0, (dot(n, uGi) + 0.30)/1.30);
  vec3 c = alb*(uKeyC*key + uGiC*gi + uUnder*(0.55 - 0.45*n.y) + uAmb*(0.6 + 0.4*n.y));
  c += alb*dynLight(vP, n);
  vec3 h = normalize(uSun + v);
  c += dawn*uKeyC*gl*pow(max(0.0,dot(n,h)), 30.0)*0.9;
  float fr = pow(1.0 - max(0.0,dot(n,v)), 3.0)*(0.12 + 0.88*dawn), sd = smoothstep(-0.45, 0.45, dot(n, uSun - uGi));
  c += fr*mix(uGiC*vec3(1.0,0.8,0.8), uKeyC*0.55, sd)*(0.30 + 0.70*max(0.0, n.y + 0.35))*1.15*(1.0 - burn) + fr*vTeam*1.1*(1.0 - uStruct01)*(1.0 - burn);   // each star rims its own side
  vec3 ec = mix(vC, vTeam, vM.x);
  c += ec*vM.y*2.7*(0.08 + 0.92*dawn)*(1.0 - 0.9*burn)*vX.z;
  if(win > 0.5){ vec2 q = pl*uWin, f = fract(q); float hh = hash21(floor(q) + 7.0); c += step(mix(0.62, 0.80, uStruct01), hh)*step(0.45, hash21(vec2(floor(q.y), 3.0)))*step(0.35, f.x)*step(0.40, f.y)*mix(vec3(1.9,1.15,0.42), vec3(1.2,1.5,1.9), step(0.93, hh))*(1.0 - burn)*vX.z*(0.5 + 0.7*hash21(floor(q)))*(uDawn.w > -1e3 ? 1.0 - 0.92*dawn : 1.0); }
  if(burn > 0.02){ float f = vnoise(vP.xz*3.0 + vec2(vP.y*2.0, -uTime*1.6)); c += vec3(1.9,0.42,0.05)*smoothstep(0.55,0.9,f)*burn; }
  c = mix(c, vec3(1.9,1.6,1.3), vX.x*0.07);
  c *= 0.35 + 0.65*vX.z;
  c = mix(c, vec3(1.6,0.36,0.05), smoothstep(-0.8, -6.0, vP.y)*0.85*uFall.z);                      // sinking into the fire
  o = vec4(grade(c), 1.0);
}`;
