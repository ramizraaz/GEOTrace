// ---------------------------------------------------------
// Cyber Grid Vertex Shader
// Renders a neon wireframe globe with pulse animations.
// ---------------------------------------------------------

precision highp float;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uTime;
uniform float uPulseIntensity;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
varying float vPulse;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;

  // Pulse wave expanding from equator
  float latPulse = sin(position.y * 10.0 - uTime * 2.0) * 0.5 + 0.5;
  float lonPulse = sin(position.x * 8.0 + uTime * 1.5) * 0.5 + 0.5;
  vPulse = latPulse * lonPulse * uPulseIntensity;

  // Slight displacement along normal for glow effect
  vec3 displaced = position + normal * vPulse * 0.003;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
