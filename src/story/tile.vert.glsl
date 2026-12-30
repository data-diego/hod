attribute vec3 aBrief;
attribute vec3 aFilm;
attribute vec3 aFallen;
attribute vec3 aBuilt;
attribute vec2 aPage;
attribute vec2 aCell;
attribute vec4 aSeed;
attribute vec4 aRole;

uniform float uAct;
uniform float uReveal;
uniform float uTime;
uniform vec4 uSizes;
uniform vec2 uPage;
uniform sampler2D uReel;

varying vec3 vColor;
varying vec3 vNormal;
varying float vStone;
varying float vBrief;
varying vec2 vPage;

const float PI = 3.14159265;

float leg(float act, float delay, float spread) {
  return clamp(act * (1.0 + spread) - delay * spread, 0.0, 1.0);
}

mat3 turn(vec3 axis, float angle) {
  float s = sin(angle), c = cos(angle);
  vec3 a = normalize(axis);
  return mat3(c) + (1.0 - c) * outerProduct(a, a) + s * mat3(0.0, a.z, -a.y, -a.z, 0.0, a.x, a.y, -a.x, 0.0);
}

void main() {
  float filmIndex = aRole.x;
  float winner = aRole.y;
  vec3 drift = aSeed.xyz - 0.5;

  float unrevealed = pow(1.0 - leg(uReveal, mix(1.0 - aPage.y, aSeed.z, 0.25), 1.2), 3.0);
  float spread = smoothstep(0.0, 1.0, leg(uAct, mix(filmIndex / 9.0, aSeed.x, 0.45), 1.1));
  float falling = leg(uAct - 1.0, mix(fract(filmIndex * 0.37), aSeed.y, 0.4), 0.9);
  float fall = mix(falling * falling, smoothstep(0.0, 1.0, falling), winner);
  float build = smoothstep(0.0, 1.0, leg(uAct - 2.0, mix(aRole.z, aSeed.z, 0.25), 1.2));

  vec3 bob = vec3(0.0, sin(uTime * 0.9 + filmIndex * 1.7) * 0.9, sin(uTime * 0.7 + filmIndex) * 1.6) * (1.0 - fall);
  vec3 at = aBrief + vec3(0.0, sin(uTime * 0.8) * 0.7, sin((aBrief.x + position.x * uSizes.x) * 0.09 + uTime * 0.8) * 1.3);
  at += (drift * vec3(50.0, 30.0, 60.0) + vec3(0.0, -60.0, 20.0)) * unrevealed;
  at = mix(at, aFilm + bob, spread) + (drift * vec3(50.0, 60.0, 90.0) + vec3(0.0, 0.0, 26.0)) * sin(spread * PI);
  at = mix(at, aFallen, fall) + drift * vec3(16.0, 0.0, 22.0) * sin(fall * PI) * (1.0 - winner);
  at = mix(at, aBuilt, build) + (drift * vec3(56.0, 30.0, 56.0) + vec3(0.0, 24.0, 0.0)) * sin(build * PI) * (1.0 - winner);

  float size = mix(uSizes.x * (1.0 - unrevealed), uSizes.y, spread);
  size = mix(size, mix(uSizes.y, uSizes.z, winner), fall);
  size = mix(size, uSizes.w, build);

  float angle = unrevealed * (1.0 - spread) * 5.0 + sin(spread * PI) * 4.0 + (fall * (1.0 - build) * (2.0 + aSeed.w * 6.0) + sin(build * PI) * 3.0) * (1.0 - winner);
  mat3 spin = turn(drift + vec3(0.001), angle);
  vNormal = spin * normal;
  vBrief = 1.0 - smoothstep(0.35, 0.8, spread);
  vPage = aPage + vec2(position.x, -position.y) / uPage;
  vStone = build * (1.0 - winner);
  float isClothEdge = (1.0 - abs(normal.z)) * step(spread + unrevealed, 0.0);

  vec3 filmColor = texture2D(uReel, aCell).rgb;
  float grey = dot(filmColor, vec3(0.3, 0.59, 0.11));
  vec3 rubble = mix(filmColor, vec3(0.36, 0.40, 0.47) * (0.55 + grey * 0.7), 0.82);
  vec3 stone = mix(vec3(0.83, 0.62, 0.34), vec3(0.98, 0.87, 0.66), 0.25 + aSeed.w * 0.6);
  stone = mix(stone, vec3(0.09, 0.40, 0.68) * (0.86 + aSeed.w * 0.3), aRole.w);
  vColor = mix(filmColor, rubble, smoothstep(0.1, 0.9, fall) * (1.0 - winner));
  vColor = mix(vColor, stone, vStone);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(at + spin * position * size * (1.0 - isClothEdge), 1.0);
}
