// ---------------------------------------------------------
// Cyber Grid Fragment Shader
// Neon wireframe overlay with scanline and glow effects.
// ---------------------------------------------------------

precision highp float;

uniform float uTime;
uniform vec3 uGridColor;       // Primary neon color (e.g., cyan)
uniform vec3 uAccentColor;     // Secondary accent (e.g., magenta)
uniform float uGridDensity;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
varying float vPulse;

float gridLine(float coord, float density, float thickness) {
  float grid = abs(fract(coord * density - 0.5) - 0.5);
  return smoothstep(thickness, thickness + 0.01, grid);
}

void main() {
  // Latitude / longitude grid lines
  float latGrid = gridLine(vUv.y, uGridDensity, 0.02);
  float lonGrid = gridLine(vUv.x, uGridDensity * 2.0, 0.02);
  float gridMask = 1.0 - min(latGrid, lonGrid);

  // Scanline effect
  float scanline = sin(vUv.y * 200.0 + uTime * 5.0) * 0.5 + 0.5;
  scanline = smoothstep(0.3, 0.7, scanline) * 0.15;

  // Rim glow
  float rim = 1.0 - max(dot(normalize(-vPosition), vNormal), 0.0);
  rim = pow(rim, 2.5);

  // Compose: grid lines + pulse glow + rim
  vec3 baseColor = mix(uGridColor, uAccentColor, vPulse);
  vec3 color = baseColor * (gridMask * 0.9 + 0.1);
  color += uAccentColor * rim * 0.5;
  color += vec3(scanline);
  color += baseColor * vPulse * 0.3;

  float alpha = max(gridMask * 0.85, rim * 0.4) + 0.05;

  gl_FragColor = vec4(color, alpha);
}
