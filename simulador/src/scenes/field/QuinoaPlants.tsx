/**
 * Procedural quinoa plants drawn with three instanced meshes (stems,
 * goosefoot leaves, panicles). Each frame samples B(t) and P(t) from the
 * precomputed solution and maps them to height, phenological stage,
 * leaf loss, damage color and frost tint. No ODE is solved here.
 */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FrostEvent } from "../../core/events";
import type { Solution } from "../../core/solvers";
import { frostLevel, leafRetention, panicleColor, plantStage } from "../../core/plantVisual";
import { damageColor, type RGB } from "../../core/visual";
import { playback } from "../playback";
import { FIELD_RADIUS, PLANT_COUNT, PLANT_ROWS, mulberry32, sampleSolution } from "./shared";

const MAX_PLANT_HEIGHT = 1.7;
const LEAVES_PER_PLANT = 7;
const GOLDEN_ANGLE = 2.39996;
const FROST_WHITE: RGB = [0.9, 0.95, 1];
const STEM_GREEN: RGB = [0.42, 0.55, 0.22];
const STEM_DRY: RGB = [0.55, 0.42, 0.25];

interface Plant {
  x: number;
  z: number;
  size: number;
  yaw: number;
  colorSeed: number;
  swayPhase: number;
  /** Per-leaf drop order in [0, 1]: lower and older leaves fall first. */
  leafDrop: number[];
  leafTone: number[];
}

/** Rhomboid, slightly toothed goosefoot leaf lying along +X in the XZ plane. */
function createLeafGeometry(): THREE.BufferGeometry {
  const outline: [number, number, number][] = [
    [0, 0, 0],
    [0.08, 0.01, 0.07],
    [0.16, 0.02, 0.12],
    [0.22, 0.02, 0.1],
    [0.3, 0.01, 0.08],
    [0.4, -0.01, 0.03],
    [0.44, -0.03, 0],
    [0.4, -0.01, -0.03],
    [0.3, 0.01, -0.08],
    [0.22, 0.02, -0.1],
    [0.16, 0.02, -0.12],
    [0.08, 0.01, -0.07],
  ];
  const center: [number, number, number] = [0.2, 0.035, 0];
  const vertices = [...outline.flat(), ...center];
  const c = outline.length;
  const indices: number[] = [];
  for (let i = 0; i < outline.length; i++) indices.push(c, i, (i + 1) % outline.length);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Grainy panicle: a cone with deterministic bumps, base at y = 0. */
function createPanicleGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.ConeGeometry(0.1, 0.46, 10, 7);
  geometry.translate(0, 0.23, 0);
  const position = geometry.attributes.position;
  const random = mulberry32(99);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const bump = 1 + (random() - 0.5) * 0.55;
    position.setX(i, x * bump);
    position.setZ(i, z * bump);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createStemGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(0.018, 0.034, 1, 6);
  geometry.translate(0, 0.5, 0);
  return geometry;
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

interface QuinoaPlantsProps {
  solution: Solution;
  K: number;
  c: number;
  frost: FrostEvent | null | undefined;
}

export function QuinoaPlants({ solution, K, c, frost }: QuinoaPlantsProps) {
  const stems = useRef<THREE.InstancedMesh>(null);
  const leaves = useRef<THREE.InstancedMesh>(null);
  const panicles = useRef<THREE.InstancedMesh>(null);

  const geometries = useMemo(
    () => ({ stem: createStemGeometry(), leaf: createLeafGeometry(), panicle: createPanicleGeometry() }),
    [],
  );
  const scratch = useMemo(
    () => ({ dummy: new THREE.Object3D(), color: new THREE.Color() }),
    [],
  );

  const plants = useMemo<Plant[]>(() => {
    const random = mulberry32(42);
    const spacing = (2 * FIELD_RADIUS) / (PLANT_ROWS - 1);
    const list: Plant[] = [];
    for (let row = 0; row < PLANT_ROWS; row++) {
      for (let col = 0; col < PLANT_ROWS; col++) {
        list.push({
          x: -FIELD_RADIUS + col * spacing + (random() - 0.5) * 0.18,
          z: -FIELD_RADIUS + row * spacing + (random() - 0.5) * 0.12,
          size: 0.82 + random() * 0.36,
          yaw: random() * Math.PI * 2,
          colorSeed: random(),
          swayPhase: random() * Math.PI * 2,
          leafDrop: Array.from({ length: LEAVES_PER_PLANT }, (_, k) => {
            const age = 1 - k / (LEAVES_PER_PLANT - 1);
            return 0.55 * random() + 0.45 * (1 - age);
          }),
          leafTone: Array.from({ length: LEAVES_PER_PLANT }, () => random()),
        });
      }
    }
    return list;
  }, []);

  useFrame((state) => {
    const stemMesh = stems.current;
    const leafMesh = leaves.current;
    const panicleMesh = panicles.current;
    if (!stemMesh || !leafMesh || !panicleMesh) return;
    const { dummy, color } = scratch;
    dummy.rotation.order = "YZX";

    const B = sampleSolution(solution, playback.time, 0);
    const P = sampleSolution(solution, playback.time, 1);
    const pressure = c * B > 1e-9 ? Math.min(P / (c * B), 1) : 1;
    const stage = plantStage(B / K, playback.time / playback.duration);
    const retention = leafRetention(pressure);
    const frostNow = frostLevel(playback.time, frost);
    const wind = state.clock.elapsedTime;

    plants.forEach((plant, i) => {
      const height = Math.max(stage.stemScale, 0.04) * MAX_PLANT_HEIGHT * plant.size;
      const sway = 0.05 * Math.sin(wind * 1.4 + plant.swayPhase) * (0.4 + stage.stemScale);
      const plantPressure = Math.min(pressure * (0.85 + 0.3 * plant.colorSeed), 1);

      // Stem, leaning with the wind.
      dummy.position.set(plant.x, 0, plant.z);
      dummy.rotation.set(0, plant.yaw, sway);
      dummy.scale.set(plant.size, height, plant.size);
      dummy.updateMatrix();
      stemMesh.setMatrixAt(i, dummy.matrix);
      const stemColor = mix(mix(STEM_GREEN, STEM_DRY, plantPressure * 0.8), FROST_WHITE, frostNow * 0.6);
      stemMesh.setColorAt(i, color.setRGB(...stemColor, THREE.SRGBColorSpace));

      // Leaves along the stem with golden-angle phyllotaxis.
      for (let k = 0; k < LEAVES_PER_PLANT; k++) {
        const index = i * LEAVES_PER_PLANT + k;
        const along = 0.14 + (k / LEAVES_PER_PLANT) * 0.72;
        const angle = plant.yaw + k * GOLDEN_ANGLE;
        const fallen = plant.leafDrop[k] > retention;
        const leafSize = stage.leafScale * plant.size * (1.15 - 0.45 * (k / LEAVES_PER_PLANT));
        if (fallen) {
          // Dropped leaf lying on the soil next to the plant.
          dummy.position.set(plant.x + Math.cos(angle) * 0.22, 0.012, plant.z - Math.sin(angle) * 0.22);
          dummy.rotation.set(0, angle, 0);
          dummy.scale.setScalar(leafSize * 0.9);
          color.setRGB(...mix(damageColor(1), FROST_WHITE, frostNow * 0.5), THREE.SRGBColorSpace);
        } else {
          const y = height * along;
          dummy.position.set(plant.x - y * Math.sin(sway) * Math.cos(plant.yaw), y, plant.z + y * Math.sin(sway) * Math.sin(plant.yaw));
          dummy.rotation.set(0, angle, 0.35 - plantPressure * 0.55);
          dummy.scale.setScalar(leafSize);
          const tone = Math.min(plantPressure * (0.75 + 0.5 * plant.leafTone[k]), 1);
          color.setRGB(...mix(damageColor(tone), FROST_WHITE, frostNow * 0.75), THREE.SRGBColorSpace);
        }
        dummy.updateMatrix();
        leafMesh.setMatrixAt(index, dummy.matrix);
        leafMesh.setColorAt(index, color);
      }

      // Panicle on top once the plant flowers.
      if (stage.panicleScale > 0.01) {
        dummy.position.set(plant.x - height * Math.sin(sway) * Math.cos(plant.yaw), height * 0.97, plant.z + height * Math.sin(sway) * Math.sin(plant.yaw));
        dummy.rotation.set(0, plant.yaw, sway);
        dummy.scale.setScalar(stage.panicleScale * plant.size * 1.1);
      } else {
        dummy.position.set(plant.x, -5, plant.z);
        dummy.scale.setScalar(0.0001);
      }
      dummy.updateMatrix();
      panicleMesh.setMatrixAt(i, dummy.matrix);
      panicleMesh.setColorAt(i, color.setRGB(...mix(panicleColor(plant.colorSeed, plantPressure * 0.8), FROST_WHITE, frostNow * 0.65), THREE.SRGBColorSpace));
    });

    for (const mesh of [stemMesh, leafMesh, panicleMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh ref={stems} args={[geometries.stem, undefined, PLANT_COUNT]} castShadow frustumCulled={false}>
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={leaves} args={[geometries.leaf, undefined, PLANT_COUNT * LEAVES_PER_PLANT]} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial roughness={0.7} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={panicles} args={[geometries.panicle, undefined, PLANT_COUNT]} castShadow frustumCulled={false}>
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  );
}
