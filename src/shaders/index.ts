/**
 * Barrel export for GEOTrace shader modules.
 *
 * Exports both the raw GLSL paths (for reference/future Metro transformer)
 * and the TypeScript ShaderMaterial factories used at runtime.
 */

// ─── TypeScript Shader Material Factories ──────────────────
export {
  createTerraShaderMaterial,
  terraVertexShader,
  terraFragmentShader,
  TERRA_DEFAULTS,
  type TerraShaderUniforms,
} from './terraShader';

export {
  createCyberShaderMaterial,
  cyberVertexShader,
  cyberFragmentShader,
  CYBER_DEFAULTS,
  type CyberShaderUniforms,
} from './cyberShader';

// ─── Mode Type ─────────────────────────────────────────────
export type ShaderMode = 'terra' | 'cyberGrid';
