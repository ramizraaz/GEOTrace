// ---------------------------------------------------------
// Terra Globe Fragment Shader
// Handles diffuse lighting, atmosphere glow, and ocean specular.
// ---------------------------------------------------------

precision highp float;

uniform float uTime;
uniform sampler2D uEarthTexture;
uniform vec3 uSunDirection;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;
varying float vElevation;

const vec3 ATMOSPHERE_COLOR = vec3(0.3, 0.6, 1.0);
const vec3 OCEAN_SPECULAR   = vec3(0.8, 0.9, 1.0);

void main() {
  vec4 earthColor = texture2D(uEarthTexture, vUv);

  // Lambertian diffuse
  float diffuse = max(dot(vNormal, uSunDirection), 0.0);
  diffuse = diffuse * 0.8 + 0.2; // ambient floor

  // Atmospheric rim lighting
  float rim = 1.0 - max(dot(normalize(-vPosition), vNormal), 0.0);
  rim = pow(rim, 3.0);
  vec3 atmosphere = ATMOSPHERE_COLOR * rim * 0.6;

  // Ocean specular highlight (where elevation is low)
  float specMask = smoothstep(-0.001, 0.0, -vElevation);
  vec3 halfDir = normalize(uSunDirection + normalize(-vPosition));
  float specular = pow(max(dot(vNormal, halfDir), 0.0), 64.0) * specMask;

  vec3 finalColor = earthColor.rgb * diffuse + atmosphere + OCEAN_SPECULAR * specular * 0.3;

  gl_FragColor = vec4(finalColor, 1.0);
}
