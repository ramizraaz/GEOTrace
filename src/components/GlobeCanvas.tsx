/**
 * GlobeCanvas — Full 3D Globe component using @react-three/fiber + Three.js.
 *
 * Architecture:
 *  • Custom ShaderMaterial dynamic swap between Terra and Cyber Grid modes
 *  • Manual OrbitControls: touch rotate, inertia, pinch zoom, distance limits
 *  • Country marker nodes at lat/lon with pulse-ring animations
 *  • Atmospheric glow halo (backside sphere with additive blend)
 *  • Smooth camera zoom transitions when focusTarget changes
 *  • 60fps 3D→2D projection exposed via onProjectionUpdate callback
 */

import React, { useRef, useMemo, useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber';
import * as THREE from 'three';

import { createTerraShaderMaterial } from '../shaders/terraShader';
import { createCyberShaderMaterial } from '../shaders/cyberShader';
import { TERRA_DEFAULTS } from '../shaders/terraShader';
import { CYBER_DEFAULTS } from '../shaders/cyberShader';
import type { MoodMode, CountryNode } from '../types';
import { latLonToSphere, DEMO_VISITED_COUNTRIES } from '../types';

// ─── Constants ─────────────────────────────────────────────
const GLOBE_RADIUS = 1.5;
const GLOBE_SEGMENTS = 96;
const MARKER_RADIUS = 0.025;
const MIN_DISTANCE = 2.5;
const MAX_DISTANCE = 8.0;
const ROTATION_SPEED = 0.003;
const INERTIA_DAMPING = 0.92;
const AUTO_ROTATE_SPEED = 0.08;
const ZOOM_LERP_SPEED = 3.0;

// ─── Projection data type for overlay synchronisation ──────
export interface ProjectionData {
  /** Map of country code → screen {x, y} at current frame */
  positions: Map<string, { x: number; y: number; visible: boolean }>;
  /** Whether the projection changed this frame */
  dirty: boolean;
}

// ─── Props ─────────────────────────────────────────────────
interface GlobeCanvasProps {
  mode: MoodMode;
  visitedCountries?: CountryNode[];
  onCountryTap?: (country: CountryNode, screenPos: { x: number; y: number }) => void;
  focusTarget?: CountryNode | null;
  /** Called at 60fps with projected screen coordinates for all markers */
  onProjectionUpdate?: (data: ProjectionData) => void;
}

// ─── Manual Orbit Controls (touch rotate, inertia, pinch zoom) ──

interface OrbitState {
  spherical: THREE.Spherical;
  velocity: { x: number; y: number };
  isDragging: boolean;
  targetSpherical: THREE.Spherical | null; // for smooth zoom-to
}

function useManualOrbitControls(focusTarget?: CountryNode | null) {
  const { camera, gl } = useThree();
  const isDragging = useRef(false);
  const previousTouch = useRef({ x: 0, y: 0 });
  const velocity = useRef({ x: 0, y: 0 });
  const spherical = useRef(new THREE.Spherical(4, Math.PI / 2, 0));
  const targetSpherical = useRef<THREE.Spherical | null>(null);
  const pinchDistance = useRef(0);

  // Set zoom target when focusTarget changes
  useEffect(() => {
    if (focusTarget) {
      const [x, y, z] = latLonToSphere(focusTarget.lat, focusTarget.lon, 1.0);
      const target = new THREE.Vector3(x, y, z);
      const targetSph = new THREE.Spherical().setFromVector3(target);
      targetSph.radius = 3.2; // zoom in closer
      targetSpherical.current = targetSph;
      // Kill inertia when zooming to target
      velocity.current = { x: 0, y: 0 };
    } else {
      targetSpherical.current = null;
    }
  }, [focusTarget]);

  useEffect(() => {
    const domElement = gl.domElement;

    const handlePointerDown = (e: PointerEvent) => {
      isDragging.current = true;
      previousTouch.current = { x: e.clientX, y: e.clientY };
      velocity.current = { x: 0, y: 0 };
      // Cancel zoom-to when user grabs the globe
      targetSpherical.current = null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging.current) return;
      const dx = e.clientX - previousTouch.current.x;
      const dy = e.clientY - previousTouch.current.y;
      previousTouch.current = { x: e.clientX, y: e.clientY };

      velocity.current = { x: dx * ROTATION_SPEED, y: dy * ROTATION_SPEED };
      spherical.current.theta -= dx * ROTATION_SPEED;
      spherical.current.phi = THREE.MathUtils.clamp(
        spherical.current.phi - dy * ROTATION_SPEED,
        0.1,
        Math.PI - 0.1
      );
    };

    const handlePointerUp = () => {
      isDragging.current = false;
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const newRadius = spherical.current.radius + e.deltaY * 0.005;
      spherical.current.radius = THREE.MathUtils.clamp(newRadius, MIN_DISTANCE, MAX_DISTANCE);
    };

    // Touch pinch zoom
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchDistance.current = Math.sqrt(dx * dx + dy * dy);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const newDist = Math.sqrt(dx * dx + dy * dy);
        const delta = (pinchDistance.current - newDist) * 0.02;
        const newRadius = spherical.current.radius + delta;
        spherical.current.radius = THREE.MathUtils.clamp(newRadius, MIN_DISTANCE, MAX_DISTANCE);
        pinchDistance.current = newDist;
      }
    };

    domElement.addEventListener('pointerdown', handlePointerDown);
    domElement.addEventListener('pointermove', handlePointerMove);
    domElement.addEventListener('pointerup', handlePointerUp);
    domElement.addEventListener('pointerleave', handlePointerUp);
    domElement.addEventListener('wheel', handleWheel, { passive: false });
    domElement.addEventListener('touchstart', handleTouchStart, { passive: true });
    domElement.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      domElement.removeEventListener('pointerdown', handlePointerDown);
      domElement.removeEventListener('pointermove', handlePointerMove);
      domElement.removeEventListener('pointerup', handlePointerUp);
      domElement.removeEventListener('pointerleave', handlePointerUp);
      domElement.removeEventListener('wheel', handleWheel);
      domElement.removeEventListener('touchstart', handleTouchStart);
      domElement.removeEventListener('touchmove', handleTouchMove);
    };
  }, [gl]);

  // Apply to camera each frame (with smooth zoom-to transition)
  useFrame((_, delta) => {
    const sph = spherical.current;

    // ── Smooth camera zoom to focusTarget ──
    if (targetSpherical.current) {
      const t = targetSpherical.current;
      const lerpFactor = 1.0 - Math.exp(-ZOOM_LERP_SPEED * delta);
      sph.theta += (t.theta - sph.theta) * lerpFactor;
      sph.phi += (t.phi - sph.phi) * lerpFactor;
      sph.radius += (t.radius - sph.radius) * lerpFactor;

      // Snap when close enough
      if (
        Math.abs(t.theta - sph.theta) < 0.005 &&
        Math.abs(t.phi - sph.phi) < 0.005 &&
        Math.abs(t.radius - sph.radius) < 0.01
      ) {
        sph.theta = t.theta;
        sph.phi = t.phi;
        sph.radius = t.radius;
        targetSpherical.current = null;
      }
    } else {
      // Inertia
      if (!isDragging.current) {
        sph.theta -= velocity.current.x;
        sph.phi = THREE.MathUtils.clamp(
          sph.phi - velocity.current.y,
          0.1,
          Math.PI - 0.1
        );
        velocity.current.x *= INERTIA_DAMPING;
        velocity.current.y *= INERTIA_DAMPING;

        // Auto-rotate when idle
        if (Math.abs(velocity.current.x) < 0.0001 && Math.abs(velocity.current.y) < 0.0001) {
          sph.theta += delta * AUTO_ROTATE_SPEED;
        }
      }
    }

    const target = new THREE.Vector3();
    target.setFromSpherical(sph);
    camera.position.copy(target);
    camera.lookAt(0, 0, 0);
  });

  return spherical;
}

// ─── Globe Mesh with Custom Shaders ────────────────────────

interface GlobeMeshProps {
  mode: MoodMode;
  visitedCountries: CountryNode[];
}

function GlobeMesh({ mode, visitedCountries }: GlobeMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  const visitedCoords = useMemo(
    () => visitedCountries.map((c) => ({ lat: c.lat, lon: c.lon })),
    [visitedCountries]
  );

  // Create shader materials (memoised per visited-coords change)
  const terraMaterial = useMemo(
    () => createTerraShaderMaterial(visitedCoords),
    [visitedCoords]
  );

  const cyberMaterial = useMemo(
    () => createCyberShaderMaterial(visitedCoords),
    [visitedCoords]
  );

  // Swap material on mode change
  useEffect(() => {
    if (!meshRef.current) return;
    const mat = mode === 'terra' ? terraMaterial : cyberMaterial;
    meshRef.current.material = mat;
    materialRef.current = mat;
  }, [mode, terraMaterial, cyberMaterial]);

  // Animate uTime uniform each frame
  useFrame((_, delta) => {
    if (materialRef.current?.uniforms?.uTime) {
      materialRef.current.uniforms.uTime.value += delta;
    }
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[GLOBE_RADIUS, GLOBE_SEGMENTS, GLOBE_SEGMENTS]} />
      <primitive object={terraMaterial} attach="material" />
    </mesh>
  );
}

// ─── Atmospheric Glow Halo ─────────────────────────────────

function AtmosphereHalo({ mode }: { mode: MoodMode }) {
  const haloColor = mode === 'terra'
    ? TERRA_DEFAULTS.atmosphereColor
    : CYBER_DEFAULTS.gridColor;

  const haloMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = 1.0 - max(dot(vViewDir, vNormal), 0.0);
          float glow = pow(rim, 4.0) * uIntensity;
          gl_FragColor = vec4(uColor * glow, glow * 0.6);
        }
      `,
      uniforms: {
        uColor: { value: haloColor.clone() },
        uIntensity: { value: mode === 'terra' ? 1.2 : 1.8 },
      },
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [mode, haloColor]);

  // Update uniforms when mode changes
  useEffect(() => {
    haloMaterial.uniforms.uColor.value = haloColor.clone();
    haloMaterial.uniforms.uIntensity.value = mode === 'terra' ? 1.2 : 1.8;
  }, [mode, haloColor, haloMaterial]);

  return (
    <mesh scale={[1.15, 1.15, 1.15]}>
      <sphereGeometry args={[GLOBE_RADIUS, 48, 48]} />
      <primitive object={haloMaterial} attach="material" />
    </mesh>
  );
}

// ─── Country Marker Nodes ──────────────────────────────────

interface CountryMarkersProps {
  countries: CountryNode[];
  mode: MoodMode;
  onTap?: (country: CountryNode, screenPos: { x: number; y: number }) => void;
}

function CountryMarkers({ countries, mode, onTap }: CountryMarkersProps) {
  const { camera, size } = useThree();

  const markerColor = mode === 'terra' ? '#FFB830' : '#00F0FF';
  const emissiveColor = mode === 'terra' ? '#FF8C00' : '#00F0FF';

  const handleClick = useCallback(
    (country: CountryNode, e: any) => {
      e.stopPropagation();
      if (onTap) {
        // Project 3D position to screen coordinates
        const pos3D = new THREE.Vector3(
          ...latLonToSphere(country.lat, country.lon, GLOBE_RADIUS + 0.03)
        );
        const projected = pos3D.project(camera);
        const screenX = (projected.x * 0.5 + 0.5) * size.width;
        const screenY = (-projected.y * 0.5 + 0.5) * size.height;
        onTap(country, { x: screenX, y: screenY });
      }
    },
    [onTap, camera, size]
  );

  return (
    <group>
      {countries.map((country) => {
        const [x, y, z] = latLonToSphere(country.lat, country.lon, GLOBE_RADIUS + 0.02);
        return (
          <mesh
            key={country.code}
            position={[x, y, z]}
            onClick={(e) => handleClick(country, e)}
          >
            <sphereGeometry args={[MARKER_RADIUS, 12, 12]} />
            <meshStandardMaterial
              color={markerColor}
              emissive={emissiveColor}
              emissiveIntensity={mode === 'terra' ? 0.6 : 1.5}
              toneMapped={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

// ─── Marker Pulse Rings ────────────────────────────────────

function MarkerPulseRings({ countries, mode }: { countries: CountryNode[]; mode: MoodMode }) {
  const ringsRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!ringsRef.current) return;
    const t = state.clock.elapsedTime;
    ringsRef.current.children.forEach((ring, i) => {
      const scale = 1.0 + Math.sin(t * 2.0 + i * 0.5) * 0.3;
      ring.scale.set(scale, scale, scale);
      const mesh = ring as THREE.Mesh;
      if (mesh.material && 'opacity' in mesh.material) {
        (mesh.material as THREE.MeshBasicMaterial).opacity =
          0.4 - Math.sin(t * 2.0 + i * 0.5) * 0.2;
      }
    });
  });

  const color = mode === 'terra' ? '#FFB830' : '#00F0FF';

  return (
    <group ref={ringsRef}>
      {countries.map((country) => {
        const [x, y, z] = latLonToSphere(country.lat, country.lon, GLOBE_RADIUS + 0.022);
        const normal = new THREE.Vector3(x, y, z).normalize();
        const quaternion = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          normal
        );

        return (
          <mesh
            key={`ring-${country.code}`}
            position={[x, y, z]}
            quaternion={quaternion}
          >
            <ringGeometry args={[MARKER_RADIUS * 1.5, MARKER_RADIUS * 2.5, 24]} />
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.4}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

// ─── 60fps Projection Updater ──────────────────────────────
// Runs inside the R3F render loop and projects all marker 3D→2D each frame.

interface ProjectionUpdaterProps {
  countries: CountryNode[];
  onProjectionUpdate?: (data: ProjectionData) => void;
}

function ProjectionUpdater({ countries, onProjectionUpdate }: ProjectionUpdaterProps) {
  const { camera, size } = useThree();
  const prevPositions = useRef<Map<string, { x: number; y: number }>>(new Map());

  useFrame(() => {
    if (!onProjectionUpdate) return;

    const positions = new Map<string, { x: number; y: number; visible: boolean }>();
    let dirty = false;

    for (const country of countries) {
      const [x, y, z] = latLonToSphere(country.lat, country.lon, GLOBE_RADIUS + 0.03);
      const pos3D = new THREE.Vector3(x, y, z);

      // Check if marker is on the visible hemisphere (dot with camera direction)
      const cameraDir = new THREE.Vector3().copy(camera.position).normalize();
      const markerDir = pos3D.clone().normalize();
      const visible = markerDir.dot(cameraDir) > -0.1; // slightly past equator

      const projected = pos3D.clone().project(camera);
      const screenX = (projected.x * 0.5 + 0.5) * size.width;
      const screenY = (-projected.y * 0.5 + 0.5) * size.height;

      positions.set(country.code, { x: screenX, y: screenY, visible });

      // Check if position changed significantly (> 0.5px)
      const prev = prevPositions.current.get(country.code);
      if (!prev || Math.abs(prev.x - screenX) > 0.5 || Math.abs(prev.y - screenY) > 0.5) {
        dirty = true;
      }
    }

    if (dirty) {
      prevPositions.current = new Map(
        Array.from(positions.entries()).map(([k, v]) => [k, { x: v.x, y: v.y }])
      );
      onProjectionUpdate({ positions, dirty: true });
    }
  });

  return null;
}

// ─── Scene (internal, rendered inside Canvas) ──────────────

interface SceneProps {
  mode: MoodMode;
  visitedCountries: CountryNode[];
  onCountryTap?: (country: CountryNode, screenPos: { x: number; y: number }) => void;
  focusTarget?: CountryNode | null;
  onProjectionUpdate?: (data: ProjectionData) => void;
}

function Scene({ mode, visitedCountries, onCountryTap, focusTarget, onProjectionUpdate }: SceneProps) {
  useManualOrbitControls(focusTarget);

  const bgColor = mode === 'terra' ? '#0a0a1a' : '#05050D';

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <ambientLight intensity={mode === 'terra' ? 0.25 : 0.08} />
      <directionalLight
        position={[5, 3, 5]}
        intensity={mode === 'terra' ? 1.4 : 0.3}
        color={mode === 'terra' ? '#FFF8E7' : '#00F0FF'}
      />
      {mode === 'cyberGrid' && (
        <pointLight
          position={[-3, -2, 4]}
          intensity={0.5}
          color="#FF00E5"
          distance={10}
        />
      )}

      <GlobeMesh mode={mode} visitedCountries={visitedCountries} />
      <AtmosphereHalo mode={mode} />
      <CountryMarkers countries={visitedCountries} mode={mode} onTap={onCountryTap} />
      <MarkerPulseRings countries={visitedCountries} mode={mode} />
      <ProjectionUpdater countries={visitedCountries} onProjectionUpdate={onProjectionUpdate} />
    </>
  );
}

// ─── GlobeCanvas (exported) ────────────────────────────────

export default function GlobeCanvas({
  mode = 'terra',
  visitedCountries = DEMO_VISITED_COUNTRIES,
  onCountryTap,
  focusTarget,
  onProjectionUpdate,
}: GlobeCanvasProps) {
  return (
    <View style={styles.container}>
      <Canvas
        style={styles.canvas}
        camera={{ position: [0, 0, 4], fov: 50, near: 0.1, far: 100 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
      >
        <Scene
          mode={mode}
          visitedCountries={visitedCountries}
          onCountryTap={onCountryTap}
          focusTarget={focusTarget}
          onProjectionUpdate={onProjectionUpdate}
        />
      </Canvas>
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
  },
  canvas: {
    flex: 1,
  },
});
