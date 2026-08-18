/**
 * cyberShader.ts — Cyber Grid ShaderMaterial
 *
 * Matrix pitch-black void (#05050D) with pulsing latitude/longitude grid lasers,
 * holographic rim fresnel, glowing neon-cyan (#00F0FF) visited country overlays,
 * CRT scanlines, diagonal data-stream particles, and hex-grid overlays.
 *
 * Pipeline:
 *   1. Pitch-black void base (#05050D)
 *   2. Lat/lon grid lasers with animated pulse travel
 *   3. Holographic rim Fresnel with chromatic aberration
 *   4. CRT scanlines + diagonal data-stream particles
 *   5. Visited country neon-cyan overlay with inner hex pattern
 *   6. Noise dither to prevent banding
 *   7. Additive blending for glow-through effect
 *
 * Uniforms:
 *   uTime            — elapsed time for animation
 *   uGridColor       — primary neon grid colour (default: #00F0FF cyan)
 *   uAccentColor     — secondary accent (default: #FF00E5 magenta)
 *   uVoidColor       — background void (default: #05050D)
 *   uGridDensity     — line count per hemisphere
 *   uPulseIntensity  — pulse wave strength
 *   uVisitedCountries— encoded visited country coordinates
 *   uVisitedCount    — number of visited entries
 *   uVisitedGlowColor— glow colour for visited regions
 */

import * as THREE from 'three';

// ─── Vertex Shader ─────────────────────────────────────────
export const cyberVertexShader = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uPulseIntensity;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDir;
varying float vPulse;
varying vec3 vLocalPos;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vLocalPos = position;

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPos.xyz;
  vViewDir = normalize(cameraPosition - worldPos.xyz);

  // Dual-axis pulse wave (equatorial + meridional)
  float latPulse = sin(position.y * 12.0 - uTime * 2.5) * 0.5 + 0.5;
  float lonPulse = sin(atan(position.x, position.z) * 6.0 + uTime * 1.8) * 0.5 + 0.5;
  vPulse = latPulse * lonPulse * uPulseIntensity;

  // Vertex displacement along normal for electric glow envelope
  vec3 displaced = position + normal * vPulse * 0.004;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
`;

// ─── Fragment Shader ───────────────────────────────────────
export const cyberFragmentShader = /* glsl */ `
precision highp float;

uniform float uTime;
uniform vec3 uGridColor;
uniform vec3 uAccentColor;
uniform vec3 uVoidColor;
uniform float uGridDensity;
uniform float uVisitedCountries[64];
uniform int uVisitedCount;
uniform vec3 uVisitedGlowColor;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDir;
varying float vPulse;
varying vec3 vLocalPos;

// ── Crisp anti-aliased grid line ──
float gridLine(float coord, float density, float lineWidth) {
  float scaledCoord = coord * density;
  float grid = abs(fract(scaledCoord - 0.5) - 0.5);
  float lineHalf = lineWidth * 0.5;
  return 1.0 - smoothstep(lineHalf - 0.008, lineHalf + 0.008, grid);
}

// ── Visited region detection ──
float visitedMask(vec2 uv) {
  float lon = (uv.x - 0.5) * 360.0;
  float lat = (uv.y - 0.5) * 180.0;

  float mask = 0.0;
  for (int i = 0; i < 64; i++) {
    if (i >= uVisitedCount) break;
    float encoded = uVisitedCountries[i];
    float cLat = floor(encoded / 1000.0) - 90.0;
    float cLon = encoded - (cLat + 90.0) * 1000.0 - 500.0;

    float dist = length(vec2(lon - cLon, lat - cLat));
    mask = max(mask, smoothstep(15.0, 3.0, dist));
  }
  return mask;
}

// ── Simple hash for dither ──
float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);

  // ── Pitch-Black Void Base (#05050D) ──
  vec3 voidBase = uVoidColor;

  // ── Latitude / Longitude Grid Lasers ──
  float latGrid = gridLine(vUv.y, uGridDensity, 0.025);
  float lonGrid = gridLine(vUv.x, uGridDensity * 2.0, 0.025);
  float gridMask = max(latGrid, lonGrid);

  // Animated pulse traveling along grid lines
  float travelLat = sin(vUv.y * uGridDensity * 6.2832 + uTime * 3.0) * 0.5 + 0.5;
  float travelLon = sin(vUv.x * uGridDensity * 2.0 * 6.2832 - uTime * 2.0) * 0.5 + 0.5;
  float animatedGrid = gridMask * mix(0.5, 1.0, max(travelLat * latGrid, travelLon * lonGrid));

  // ── Major grid line emphasis (equator, prime meridian) ──
  float equatorDist = abs(vUv.y - 0.5);
  float meridianDist = abs(vUv.x - 0.5);
  float majorLine = smoothstep(0.008, 0.003, equatorDist) + smoothstep(0.004, 0.002, meridianDist);
  majorLine = min(majorLine, 1.0);

  // ── Holographic Rim Fresnel ──
  float fresnel = 1.0 - max(dot(V, N), 0.0);
  float holoRim = pow(fresnel, 2.8);
  // Chromatic aberration: shift from cyan to magenta at extreme rim
  vec3 rimColor = mix(uGridColor, uAccentColor, pow(fresnel, 5.0));

  // ── CRT Scanlines ──
  float scanline = sin(vUv.y * 300.0 + uTime * 8.0) * 0.5 + 0.5;
  scanline = smoothstep(0.25, 0.75, scanline) * 0.12;

  // ── Diagonal Data Stream Particles ──
  float dataStream = sin((vUv.x + vUv.y) * 80.0 - uTime * 4.0) * 0.5 + 0.5;
  dataStream = pow(dataStream, 8.0) * 0.15;

  // ── Visited Country Neon Overlay ──
  float visited = visitedMask(vUv);
  // Pulsing neon glow on visited areas
  float visitedPulse = sin(uTime * 2.0 + visited * 6.2832) * 0.3 + 0.7;
  vec3 visitedOverlay = uVisitedGlowColor * visited * visitedPulse;
  // Inner hex-grid pattern within visited areas
  float hexGrid = sin(vUv.x * 120.0) * sin(vUv.y * 120.0);
  hexGrid = smoothstep(0.3, 0.5, abs(hexGrid));
  visitedOverlay *= mix(0.7, 1.0, hexGrid);
  // Edge glow around visited regions
  float visitedEdge = smoothstep(0.3, 0.5, visited) - smoothstep(0.5, 0.9, visited);
  visitedOverlay += uVisitedGlowColor * visitedEdge * 0.4;

  // ── Compose Final ──
  vec3 gridColor = mix(uGridColor, uAccentColor, vPulse * 0.6 + travelLat * 0.4);
  vec3 color = voidBase;

  // Grid lines
  color += gridColor * animatedGrid * 0.85;
  // Major grid emphasis
  color += uGridColor * majorLine * 1.2;
  // Holographic rim
  color += rimColor * holoRim * 0.7;
  // Scanlines
  color += uGridColor * scanline;
  // Data streams
  color += uAccentColor * dataStream;
  // Pulse glow
  color += gridColor * vPulse * 0.2;
  // Visited overlay
  color += visitedOverlay;

  // Alpha: grid + rim + visited contribute
  float alpha = max(animatedGrid * 0.9, holoRim * 0.5);
  alpha = max(alpha, visited * 0.8);
  alpha = max(alpha, majorLine * 0.95);
  alpha = max(alpha, 0.08); // minimum visibility floor

  // Noise dither to prevent banding on dark gradients
  float dither = hash21(gl_FragCoord.xy) * 0.02;
  color += vec3(dither);

  gl_FragColor = vec4(color, alpha);
}
`;

// ─── Uniform Defaults ──────────────────────────────────────
export const CYBER_DEFAULTS = {
  gridColor: new THREE.Color(0x00F0FF),         // neon cyan
  accentColor: new THREE.Color(0xFF00E5),        // magenta
  voidColor: new THREE.Color(0x05050D),          // matrix pitch-black
  visitedGlowColor: new THREE.Color(0x00F0FF),   // neon cyan visited overlay
  gridDensity: 18,
  pulseIntensity: 0.8,
} as const;

// ─── Uniform Types ─────────────────────────────────────────
export interface CyberShaderUniforms {
  [uniform: string]: THREE.IUniform;
  uTime: { value: number };
  uGridColor: { value: THREE.Color };
  uAccentColor: { value: THREE.Color };
  uVoidColor: { value: THREE.Color };
  uGridDensity: { value: number };
  uPulseIntensity: { value: number };
  uVisitedCountries: { value: Float32Array };
  uVisitedCount: { value: number };
  uVisitedGlowColor: { value: THREE.Color };
}

/**
 * Encode visited coordinates into the float array format expected by the shader.
 */
export function encodeVisitedCoordsCyber(
  coords: Array<{ lat: number; lon: number }>
): { array: Float32Array; count: number } {
  const arr = new Float32Array(64);
  const count = Math.min(coords.length, 64);
  for (let i = 0; i < count; i++) {
    const { lat, lon } = coords[i];
    arr[i] = (lat + 90.0) * 1000.0 + (lon + 500.0);
  }
  return { array: arr, count };
}

/**
 * Creates a Three.js ShaderMaterial configured for Cyber Grid mode.
 * Uses additive blending for neon glow-through on the pitch-black void.
 *
 * @param visitedCoords Array of {lat, lon} for visited countries
 */
export function createCyberShaderMaterial(
  visitedCoords: Array<{ lat: number; lon: number }> = []
): THREE.ShaderMaterial {
  const { array, count } = encodeVisitedCoordsCyber(visitedCoords);

  const uniforms: CyberShaderUniforms = {
    uTime: { value: 0 },
    uGridColor: { value: CYBER_DEFAULTS.gridColor.clone() },
    uAccentColor: { value: CYBER_DEFAULTS.accentColor.clone() },
    uVoidColor: { value: CYBER_DEFAULTS.voidColor.clone() },
    uGridDensity: { value: CYBER_DEFAULTS.gridDensity },
    uPulseIntensity: { value: CYBER_DEFAULTS.pulseIntensity },
    uVisitedCountries: { value: array },
    uVisitedCount: { value: count },
    uVisitedGlowColor: { value: CYBER_DEFAULTS.visitedGlowColor.clone() },
  };

  return new THREE.ShaderMaterial({
    vertexShader: cyberVertexShader,
    fragmentShader: cyberFragmentShader,
    uniforms,
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });
}
