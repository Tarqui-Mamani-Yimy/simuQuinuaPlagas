/**
 * 3D field scene: an Altiplano quinoa parcel whose plants grow, flower,
 * lose leaves and change color with the precomputed B(t) and P(t), with
 * moths and parasitoid wasps from P(t) and E(t), rain from r(t) and
 * frost on the frost day.
 *
 * IMPORTANT: scenes never solve ODEs. The solution is precomputed with
 * the core solvers (see App.tsx) and only played back here.
 */

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { FrostEvent } from "../core/events";
import type { Seasonal } from "../core/params";
import type { Solution } from "../core/solvers";
import { advancePlayback } from "./playback";
import { Insects } from "./field/Insects";
import { Landscape } from "./field/Landscape";
import { QuinoaPlants } from "./field/QuinoaPlants";
import { Rain } from "./field/Rain";

/** Advances the shared playback clock once per frame. */
function PlaybackClock() {
  useFrame((_, delta) => advancePlayback(delta));
  return null;
}

export interface FieldSceneProps {
  solution: Solution;
  K: number;
  c: number;
  seasonal?: Seasonal;
  frost?: FrostEvent | null;
}

export function FieldScene({ solution, K, c, seasonal, frost }: FieldSceneProps) {
  return (
    <Canvas
      shadows
      camera={{ position: [13, 6.5, 15], fov: 48, near: 0.1, far: 1000 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <PlaybackClock />
      <Landscape seasonal={seasonal} frost={frost} />
      <QuinoaPlants solution={solution} K={K} c={c} frost={frost} />
      <Insects solution={solution} />
      <Rain seasonal={seasonal} />
      <OrbitControls target={[0, 0.8, 0]} maxPolarAngle={1.45} minDistance={3} maxDistance={70} />
    </Canvas>
  );
}
