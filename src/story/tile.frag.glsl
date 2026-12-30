uniform float uHatch;

varying vec3 vColor;
varying vec3 vNormal;
varying float vStone;
varying float vRelief;

const vec3 SUN = vec3(0.42, 0.70, 0.58);

void main() {
  float light = max(0.0, dot(normalize(vNormal), SUN));
  float shade = 1.0 - smoothstep(0.0, 0.66, light);
  vec3 color = vColor * mix(1.0, 0.62, shade * vRelief);
  float line = step(fract((gl_FragCoord.x + gl_FragCoord.y) / uHatch), shade * 0.46);
  color = mix(color, color * vec3(0.52, 0.44, 0.36), line * vStone);
  gl_FragColor = vec4(color, 1.0);
}
