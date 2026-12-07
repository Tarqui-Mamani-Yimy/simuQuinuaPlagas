/**
 * Rain whose visible amount follows the seasonal forcing r(t) of the
 * selected parameters (rainIntensity). Decorative falling streaks only.
 */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Seasonal } from "../../core/params";
import { rainIntensity } from "../../core/plantVisual";
import { playback } from "../playback";
import { mulberry32 } from "./shared";

const DROPS = 1200;
const AREA = 12;
const TOP = 11;
const FALL_SPEED = 13;

export function Rain({ seasonal }: { seasonal: Seasonal | undefined }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const scratch = useMemo(() => ({ dummy: new THREE.Object3D(), hidden: new THREE.Matrix4().makeScale(0, 0, 0) }), []);
  const drops = useMemo(() => {
    const random = mulberry32(31);
    return Array.from({ length: DROPS }, () => ({
      x: (random() * 2 - 1) * AREA,
      z: (random() * 2 - 1) * AREA,
      offset: random() * TOP,
      speed: FALL_SPEED * (0.8 + random() * 0.4),
    }));
  }, []);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const { dummy, hidden } = scratch;
    const visible = Math.round(rainIntensity(playback.time, seasonal) * DROPS);
    const t = state.clock.elapsedTime;
    drops.forEach((drop, i) => {
      if (i >= visible) {
        mesh.setMatrixAt(i, hidden);
        return;
      }
      const y = TOP - ((t * drop.speed + drop.offset) % TOP);
      dummy.position.set(drop.x, y, drop.z);
      dummy.rotation.set(0, 0, 0.08);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, DROPS]} frustumCulled={false}>
      <boxGeometry args={[0.008, 0.3, 0.008]} />
      <meshBasicMaterial color="#d6e8ff" transparent opacity={0.55} />
    </instancedMesh>
  );
}
