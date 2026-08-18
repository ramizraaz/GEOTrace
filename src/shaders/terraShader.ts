/**
 * terraShader.ts — Terra Globe ShaderMaterial
 *
 * Rayleigh atmospheric rim scattering with warm golden/amber glow
 * for visited country fills and realistic Lambertian diffuse lighting.
 *
 * Pipeline:
 *   1. Procedural continent/ocean mask via layered FBM noise
 *   2. Visited-country highlight from encoded coordinate regions
 *   3. Lambertian diffuse + Half-Lambert soft terminator
 *   4. Rayleigh-inspired atmospheric rim (warm sun-side, cool shadow-side)
 *   5. Ocean Blinn-Phong specular
 *   6. Subsurface scattering approximation on landmasses
 *   7. Reinhard tone mapping + sRGB gamma
 *
 * Uniforms:
 *   uTime            — elapsed seconds for subtle animation
 *   uSunDirection    — world-space normalised sun vector
 *   uAtmosphereColor — atmosphere rim tint (golden amber default)
 *   uVisitedColor    — warm fill for visited countries
 *   uOceanColor      — deep ocean base
 *   uLandColor       — natural land base
 *   uVisitedCountries— Float32Array[64] encoded visited coordinates
 *   uVisitedCount    — active entry count
 */

import * as THREE from 'three';

// ─── Vertex Shader ─────────────────────────────────────────
export const terraVertexShader = /* glsl */ `
precision highp float;

uniform float uTime;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDir;
varying float vElevation;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPos.xyz;
  vViewDir = normalize(cameraPosition - worldPos.xyz);

  // Subtle procedural elevation for terrain micro-relief
  float e1 = sin(uv.x * 25.0 + uTime * 0.08) * cos(uv.y * 18.0 + uTime * 0.05);
  float e2 = sin(uv.x * 50.0 - uTime * 0.12) * cos(uv.y * 35.0 + uTime * 0.03);
  float elevation = e1 * 0.0015 + e2 * 0.0006;
  vec3 displaced = position + normal * elevation;
  vElevation = elevation;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
`;

// ─── Fragment Shader ───────────────────────────────────────
export const terraFragmentShader = /* glsl */ `
precision highp float;

uniform float uTime;
uniform vec3 uSunDirection;
uniform vec3 uAtmosphereColor;
uniform vec3 uVisitedColor;
uniform vec3 uOceanColor;
uniform vec3 uLandColor;
uniform float uVisitedCountries[64];
uniform int uVisitedCount;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDir;
varying float vElevation;

// ── Procedural Noise (FBM) ──
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f); // smoothstep interpolation
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.0;
    a *= 0.5;
  }
  return v;
}

float continentMask(vec2 uv) {
  float n = fbm(uv * 4.5 + vec2(3.7, 1.2));
  return smoothstep(0.38, 0.55, n);
}

// ── Visited Region Check ──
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
    mask = max(mask, smoothstep(15.0, 4.0, dist));
  }
  return mask;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  vec3 L = normalize(uSunDirection);

  // ── Lambertian Diffuse ──
  float NdotL = max(dot(N, L), 0.0);
  float diffuse = NdotL * 0.75 + 0.25;

  // ── Half-Lambert Soft Terminator ──
  float halfLambert = dot(N, L) * 0.5 + 0.5;
  halfLambert = halfLambert * halfLambert;

  // ── Rayleigh Atmospheric Rim Scattering ──
  // Physically-inspired: stronger on sun-lit limb, blue on shadow side
  float rimFactor = 1.0 - max(dot(V, N), 0.0);
  float rayleighRim = pow(rimFactor, 3.5);
  float sunSideFactor = max(dot(N, L), 0.0);
  vec3 warmRim = mix(
    vec3(0.15, 0.25, 0.65),      // cool blue (shadow side — Rayleigh scattering)
    uAtmosphereColor,              // warm golden/amber (sun side)
    sunSideFactor
  );
  // Add subtle chromatic variation at horizon
  float chromaticShift = pow(rimFactor, 6.0);
  warmRim += vec3(0.2, 0.05, 0.0) * chromaticShift * sunSideFactor;
  vec3 atmosphere = warmRim * rayleighRim * 0.85;

  // ── Surface Color ──
  float land = continentMask(vUv);
  // Ocean shimmer animation
  float oceanShimmer = 0.85 + 0.15 * sin(uTime * 0.3 + vUv.x * 30.0 + vUv.y * 20.0);
  vec3 baseOcean = uOceanColor * oceanShimmer;
  // Land has slight color variation via noise
  float landVariation = noise(vUv * 12.0) * 0.15;
  vec3 baseLand = uLandColor + vec3(landVariation * 0.3, landVariation * 0.2, 0.0);
  vec3 surfaceColor = mix(baseOcean, baseLand, land);

  // ── Visited Country Highlight ──
  float visited = visitedMask(vUv) * land;
  // Warm pulsing glow on visited areas
  float pulse = sin(uTime * 1.5) * 0.15 + 0.85;
  vec3 visitedGlow = uVisitedColor * pulse;
  // Blend: visited areas get the golden amber highlight
  surfaceColor = mix(surfaceColor, visitedGlow + uVisitedColor * 0.25, visited * 0.75);

  // ── Ocean Specular (Blinn-Phong) ──
  vec3 H = normalize(L + V);
  float specular = pow(max(dot(N, H), 0.0), 96.0) * (1.0 - land) * 0.45;
  vec3 specColor = vec3(0.9, 0.95, 1.0) * specular;

  // ── Subsurface Scattering Approximation ──
  // Edge glow on land masses where light passes through atmosphere
  float sss = pow(max(dot(V, -L), 0.0), 4.0) * land * 0.08;
  vec3 sssColor = uVisitedColor * sss;

  // ── Night-side City Lights Approximation ──
  float nightMask = 1.0 - smoothstep(-0.1, 0.15, NdotL);
  float cities = pow(noise(vUv * 60.0), 3.0) * land * nightMask * 0.5;
  vec3 cityGlow = vec3(1.0, 0.85, 0.5) * cities;

  // ── Final Composition ──
  vec3 finalColor = surfaceColor * halfLambert + atmosphere + specColor + sssColor + cityGlow;

  // Vignette darkening at globe edges
  float vignette = smoothstep(0.0, 0.3, dot(V, N));
  finalColor *= mix(0.55, 1.0, vignette);

  // Reinhard tone mapping
  finalColor = finalColor / (finalColor + vec3(1.0));
  // sRGB gamma correction
  finalColor = pow(finalColor, vec3(1.0 / 2.2));

  gl_FragColor = vec4(finalColor, 1.0);
}
`;

// ─── Uniform Defaults ──────────────────────────────────────
export const TERRA_DEFAULTS = {
  atmosphereColor: new THREE.Color(0.95, 0.7, 0.3),   // warm golden amber
  visitedColor: new THREE.Color(1.0, 0.78, 0.3),       // golden highlight
  oceanColor: new THREE.Color(0.08, 0.18, 0.42),       // deep ocean blue
  landColor: new THREE.Color(0.22, 0.38, 0.18),        // natural green
  sunDirection: new THREE.Vector3(5, 3, 5).normalize(),
} as const;

// ─── Uniform Types ─────────────────────────────────────────

export interface TerraShaderUniforms {
  [uniform: string]: THREE.IUniform;
  uTime: { value: number };
  uSunDirection: { value: THREE.Vector3 };
  uAtmosphereColor: { value: THREE.Color };
  uVisitedColor: { value: THREE.Color };
  uOceanColor: { value: THREE.Color };
  uLandColor: { value: THREE.Color };
  uVisitedCountries: { value: Float32Array };
  uVisitedCount: { value: number };
}

/**
 * Encode visited coordinates into the float array format expected by the shader.
 * Each entry packs lat+lon into a single float: (lat+90)*1000 + (lon+500)
 */
export function encodeVisitedCoords(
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
 * Creates a Three.js ShaderMaterial configured for Terra mode.
 * @param visitedCoords Array of {lat, lon} for visited countries
 */
export function createTerraShaderMaterial(
  visitedCoords: Array<{ lat: number; lon: number }> = []
): THREE.ShaderMaterial {
  const { array, count } = encodeVisitedCoords(visitedCoords);

  const uniforms: TerraShaderUniforms = {
    uTime: { value: 0 },
    uSunDirection: { value: TERRA_DEFAULTS.sunDirection.clone() },
    uAtmosphereColor: { value: TERRA_DEFAULTS.atmosphereColor.clone() },
    uVisitedColor: { value: TERRA_DEFAULTS.visitedColor.clone() },
    uOceanColor: { value: TERRA_DEFAULTS.oceanColor.clone() },
    uLandColor: { value: TERRA_DEFAULTS.landColor.clone() },
    uVisitedCountries: { value: array },
    uVisitedCount: { value: count },
  };

  return new THREE.ShaderMaterial({
    vertexShader: terraVertexShader,
    fragmentShader: terraFragmentShader,
    uniforms,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });
}
