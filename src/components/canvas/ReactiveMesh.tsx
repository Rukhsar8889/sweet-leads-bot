"use client";
// React Compiler can't verify that per-frame uniform mutation (the standard
// three.js/R3F pattern: mutate `.value` outside React's render phase, every
// tick) is safe, and flags it as an immutability violation. Opting this file
// out is the documented escape hatch for imperative canvas/three.js code.
"use no memo";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uAudioLevel;
  uniform float uIdleFloat;
  varying vec3 vNormal;

  // Cheap 3D noise (Ashima-style, trimmed) for organic surface distortion.
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  void main() {
    vNormal = normal;
    float idle = snoise(position * 1.5 + uTime * 0.15) * uIdleFloat * 0.08;
    float reactive = uAudioLevel * (0.5 + 0.5 * snoise(position * 2.0 + uTime * 0.6));
    vec3 displaced = position + normal * (idle + reactive * 0.35);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColorPrimary;
  uniform vec3 uColorAccent;
  uniform float uAudioLevel;
  varying vec3 vNormal;

  void main() {
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.0);
    vec3 color = mix(uColorPrimary, uColorAccent, fresnel + uAudioLevel * 0.3);
    gl_FragColor = vec4(color, 1.0);
  }
`;

type ReactiveMeshProps = {
  getAudioLevel: () => number;
  idleFloat: boolean;
};

export function ReactiveMesh({ getAudioLevel, idleFloat }: ReactiveMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const smoothedLevel = useRef(0);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAudioLevel: { value: 0 },
      uIdleFloat: { value: idleFloat ? 1 : 0 },
      uColorPrimary: { value: new THREE.Color("#7c3aed") },
      uColorAccent: { value: new THREE.Color("#0891b2") },
    }),
    [idleFloat],
  );

  // useFrame runs outside React's render cycle (R3F's own RAF loop), so
  // mutating uniforms.value here every tick is the standard three.js/R3F
  // pattern, not a React state bug — react-hooks/immutability can't
  // distinguish that from an unsafe render-time mutation.
  /* eslint-disable react-hooks/immutability */
  useFrame((state, delta) => {
    if (!meshRef.current) return;

    const rawLevel = getAudioLevel();
    smoothedLevel.current = THREE.MathUtils.lerp(
      smoothedLevel.current,
      rawLevel,
      0.15,
    );

    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uAudioLevel.value = smoothedLevel.current;
    uniforms.uIdleFloat.value = idleFloat ? 1 : 0;

    if (idleFloat) {
      meshRef.current.rotation.y += delta * 0.15;
      meshRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.3) * 0.1;
    }
  });
  /* eslint-enable react-hooks/immutability */

  return (
    // detail=4 -> ~40k-tier vertex count is overkill for a hero icosahedron;
    // detail=2 keeps the silhouette smooth within the 32-64 segment budget
    // (ui-ux-pro-max threejs guideline: hero objects 32-64, not 64+ blindly).
    <mesh ref={meshRef}>
      <icosahedronGeometry args={[1.4, 2]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
      />
    </mesh>
  );
}
