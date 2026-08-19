"use client";

import { Canvas } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { ReactiveMesh } from "./ReactiveMesh";

type SceneProps = {
  getAudioLevel: () => number;
  reducedMotion: boolean;
  lowPower: boolean;
};

export function Scene({ getAudioLevel, reducedMotion, lowPower }: SceneProps) {
  return (
    <Canvas
      camera={{ position: [0, 0, 4.5], fov: 45 }}
      dpr={lowPower ? 1 : [1, 2]}
      gl={{ antialias: !lowPower, alpha: true }}
    >
      <ambientLight intensity={0.4} />
      <pointLight position={[3, 2, 4]} intensity={1.2} color="#a78bfa" />
      <pointLight position={[-3, -2, -2]} intensity={0.8} color="#0891b2" />

      <ReactiveMesh getAudioLevel={getAudioLevel} idleFloat={!reducedMotion} />

      {!lowPower && (
        <Sparkles
          count={80}
          scale={6}
          size={2}
          speed={reducedMotion ? 0 : 0.3}
          color="#a78bfa"
          opacity={0.5}
        />
      )}
    </Canvas>
  );
}
