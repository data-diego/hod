uniform float uHatch;
uniform sampler2D uBrief;

varying vec3 vColor;
varying vec3 vNormal;
varying float vStone;
varying float vBrief;
varying vec2 vPage;

const vec3 SUN = vec3(0.42, 0.70, 0.58);

void main() {
  vec4 brief = texture2D(uBrief, vPage);
  if (vBrief > 0.5 && brief.a < 0.5) discard;
  float light = max(0.0, dot(normalize(vNormal), SUN));
  float shade = 1.0 - smoothstep(0.0, 0.66, light);
  vec3 color = mix(vColor, brief.rgb, vBrief * brief.a) * mix(1.0, 0.62, shade);
  float line = step(fract((gl_FragCoord.x + gl_FragCoord.y) / uHatch), shade * 0.46);
  color = mix(color, color * vec3(0.52, 0.44, 0.36), line * vStone);
  gl_FragColor = vec4(color, 1.0);
}
