"use client";

import dynamic from "next/dynamic";

const Hero3D = dynamic(
  () => import("./Hero3D").then((mod) => mod.Hero3D),
  { ssr: false },
);

type Hero3DLoaderProps = {
  getAudioLevel: () => number;
};

export function Hero3DLoader({ getAudioLevel }: Hero3DLoaderProps) {
  return <Hero3D getAudioLevel={getAudioLevel} />;
}
