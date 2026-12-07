/**
 * Kcona kcona moths (pest P) and parasitoid wasps (natural enemy E) with
 * flapping wings. The visible count of each swarm is proportional to
 * P(t) or E(t) sampled from the precomputed solution; flight paths are
 * decorative motion, not physics. No ODE is solved here.
 */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Solution } from "../../core/solvers";
import { particleCount } from "../../core/visual";
import { playback } from "../playback";
import { FIELD_RADIUS, maxOf, mulberry32, sampleSolution } from "./shared";

interface SpeciesLook {
  /** Exaggerated display size so insects read at field scale. */
  size: number;
  bodyColor: string;
  wingColor: string;
  wingOpacity: number;
  bodyLength: number;
  bodyRadius: number;
  /** Wing triangle: [trailing x, span z, leading x]. */
  wing: [number, number, number];
  flapRate: number;
  flapAmplitude: number;
  /** Flight radius, cruising height range and speed. */
  roam: number;
  heightMin: number;
  heightMax: number;
  speed: number;
}

const MOTH: SpeciesLook = {
  size: 1.8,
  bodyColor: "#5b4c3d",
  wingColor: "#9c8a6e",
  wingOpacity: 1,
  bodyLength: 0.07,
  bodyRadius: 0.016,
  wing: [-0.05, 0.095, 0.035],
  flapRate: 16,
  flapAmplitude: 0.9,
  roam: 0.7,
  heightMin: 0.4,
  heightMax: 1.9,
  speed: 0.9,
};

const WASP: SpeciesLook = {
  size: 1.9,
  bodyColor: "#1f1a17",
  wingColor: "#e8f1ff",
  wingOpacity: 0.55,
  bodyLength: 0.075,
  bodyRadius: 0.011,
  wing: [-0.06, 0.07, 0.02],
  flapRate: 32,
  flapAmplitude: 0.55,
  roam: 1.6,
  heightMin: 0.9,
  heightMax: 2.8,
  speed: 1.7,
};

/** Rounded wing as a triangle fan from the wing root, spanning +Z. */
function createWingGeometry([trailing, span, leading]: SpeciesLook["wing"]): THREE.BufferGeometry {
  const outline: [number, number][] = [
    [0.02, 0],
    [leading, span * 0.55],
    [leading * 0.6, span * 0.9],
    [(leading + trailing) / 2, span],
    [trailing * 0.8, span * 0.85],
    [trailing, span * 0.45],
    [-0.025, 0.004],
  ];
  const vertices = [0, 0, 0, ...outline.flatMap(([x, z]) => [x, 0, z])];
  const indices: number[] = [];
  for (let i = 1; i < outline.length; i++) indices.push(0, i, i + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createBodyGeometry(look: SpeciesLook): THREE.BufferGeometry {
  const geometry = new THREE.CapsuleGeometry(look.bodyRadius, look.bodyLength, 4, 8);
  geometry.rotateZ(Math.PI / 2); // body along +X (flight direction)
  return geometry;
}

interface SwarmProps {
  solution: Solution;
  /** Solution component driving the count: 1 = pest P, 2 = enemy E. */
  component: 1 | 2;
  cap: number;
  look: SpeciesLook;
  seed: number;
}

function Swarm({ solution, component, cap, look, seed }: SwarmProps) {
  const bodies = useRef<THREE.InstancedMesh>(null);
  const leftWings = useRef<THREE.InstancedMesh>(null);
  const rightWings = useRef<THREE.InstancedMesh>(null);

  const geometries = useMemo(() => ({ body: createBodyGeometry(look), wing: createWingGeometry(look.wing) }), [look]);
  const scratch = useMemo(
    () => ({
      dummy: new THREE.Object3D(),
      local: new THREE.Matrix4(),
      mirror: new THREE.Matrix4().makeScale(1, 1, -1),
      out: new THREE.Matrix4(),
      hidden: new THREE.Matrix4().makeScale(0, 0, 0),
    }),
    [],
  );
  const scale = useMemo(() => Math.max(maxOf(solution, component), 1e-9), [solution, component]);
  const insects = useMemo(() => {
    const random = mulberry32(seed);
    return Array.from({ length: cap }, () => ({
      x: (random() * 2 - 1) * FIELD_RADIUS,
      z: (random() * 2 - 1) * FIELD_RADIUS,
      y: look.heightMin + random() * (look.heightMax - look.heightMin),
      phase: random() * Math.PI * 2,
      omega: look.speed * (0.6 + random() * 0.8),
    }));
  }, [cap, look, seed]);

  useFrame((state) => {
    const body = bodies.current;
    const left = leftWings.current;
    const right = rightWings.current;
    if (!body || !left || !right) return;
    const { dummy, local, mirror, out, hidden } = scratch;
    const visible = particleCount(sampleSolution(solution, playback.time, component), scale, cap);
    const t = state.clock.elapsedTime;

    insects.forEach((bug, i) => {
      if (i >= visible) {
        body.setMatrixAt(i, hidden);
        left.setMatrixAt(i, hidden);
        right.setMatrixAt(i, hidden);
        return;
      }
      const a = bug.omega * t + bug.phase;
      const x = bug.x + look.roam * Math.sin(a);
      const z = bug.z + look.roam * Math.cos(0.8 * a);
      const y = bug.y + 0.18 * Math.sin(3 * a);
      const vx = look.roam * Math.cos(a);
      const vz = -0.8 * look.roam * Math.sin(0.8 * a);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, Math.atan2(-vz, vx), 0.15 * Math.sin(2 * a));
      dummy.scale.setScalar(look.size);
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);

      const flap = look.flapAmplitude * Math.sin(t * look.flapRate + bug.phase);
      local.makeRotationX(flap);
      left.setMatrixAt(i, out.multiplyMatrices(dummy.matrix, local));
      local.makeRotationX(-flap).multiply(mirror);
      right.setMatrixAt(i, out.multiplyMatrices(dummy.matrix, local));
    });
    for (const mesh of [body, left, right]) mesh.instanceMatrix.needsUpdate = true;
  });

  const wingMaterial = (
    <meshStandardMaterial
      color={look.wingColor}
      side={THREE.DoubleSide}
      transparent={look.wingOpacity < 1}
      opacity={look.wingOpacity}
      roughness={0.6}
    />
  );
  return (
    <group>
      <instancedMesh ref={bodies} args={[geometries.body, undefined, cap]} castShadow frustumCulled={false}>
        <meshStandardMaterial color={look.bodyColor} roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={leftWings} args={[geometries.wing, undefined, cap]} frustumCulled={false}>
        {wingMaterial}
      </instancedMesh>
      <instancedMesh ref={rightWings} args={[geometries.wing, undefined, cap]} frustumCulled={false}>
        {wingMaterial}
      </instancedMesh>
    </group>
  );
}

/** Pest moths from P(t) and parasitoid wasps from E(t). */
export function Insects({ solution }: { solution: Solution }) {
  return (
    <>
      <Swarm solution={solution} component={1} cap={180} look={MOTH} seed={10} />
      <Swarm solution={solution} component={2} cap={100} look={WASP} seed={17} />
    </>
  );
}
