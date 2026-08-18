// ---------------------------------------------------------
// Terra Globe Vertex Shader
// Renders a photorealistic earth sphere with atmospheric rim.
// ---------------------------------------------------------

precision highp float;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uTime;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
varying float vElevation;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;

  // Subtle vertex displacement for terrain relief
  float elevation = sin(uv.x * 20.0 + uTime * 0.1) * cos(uv.y * 15.0) * 0.002;
  vec3 displaced = position + normal * elevation;
  vElevation = elevation;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
