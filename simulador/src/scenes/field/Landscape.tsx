/**
 * Altiplano landscape around the quinoa parcel: furrowed parcel soil,
 * rolling puna terrain with ichu grass, a ring of snow-capped Andean
 * peaks, sky, fog and lights. Frost whitens the ground; rain dims the
 * sun. Values come from the precomputed solution via the playback clock.
 */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import * as THREE from "three";
import type { FrostEvent } from "../../core/events";
import type { Seasonal } from "../../core/params";
import { frostLevel, rainIntensity } from "../../core/plantVisual";
import { playback } from "../playback";
import { FIELD_RADIUS, PLANT_ROWS, mulberry32 } from "./shared";

const TERRAIN_SIZE = 560;
const PARCEL_MARGIN = 2;
const GRASS_TUFTS = 520;
const PEAKS = 18;

/** Terrain height: flat parcel, rolling puna hills beyond it. */
export function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const flatEdge = FIELD_RADIUS + PARCEL_MARGIN + 4;
  if (r <= flatEdge) return 0;
  const ramp = Math.min((r - flatEdge) / 60, 1);
  const hills = 1.4 * Math.sin(x * 0.05) + 1.0 * Math.cos(z * 0.07) + 0.7 * Math.sin((x + z) * 0.11) + 2.2;
  return 0.5 * ramp * ramp * Math.max(hills, 0) + Math.max(r - 110, 0) * 0.05;
}

function useTerrainGeometry(): THREE.BufferGeometry {
  return useMemo(() => {
    const geometry = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 220, 220);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.attributes.position;
    const colors = new Float32Array(position.count * 3);
    const puna = new THREE.Color("#b49a5c");
    const dryGrass = new THREE.Color("#c8b27a");
    const soil = new THREE.Color("#6f5032");
    const mixed = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      position.setY(i, terrainHeight(x, z) - 0.02);
      const r = Math.hypot(x, z);
      const noise = 0.5 + 0.5 * Math.sin(x * 0.9) * Math.cos(z * 0.7);
      mixed.copy(puna).lerp(dryGrass, noise * 0.6);
      const nearParcel = Math.min(Math.max((r - FIELD_RADIUS - 1) / 6, 0), 1);
      mixed.lerp(soil, 1 - nearParcel);
      colors.set([mixed.r, mixed.g, mixed.b], i * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }, []);
}

/** Procedural furrowed soil texture for the planted parcel. */
function useFurrowTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#6a4a2c";
    ctx.fillRect(0, 0, size, size);
    // Dark furrows between the plant rows (same grid as QuinoaPlants).
    // Canvas top (v = 1) maps to world z = -half after the plane rotation.
    const half = FIELD_RADIUS + PARCEL_MARGIN;
    const spacing = (2 * FIELD_RADIUS) / (PLANT_ROWS - 1);
    for (let row = -1; row < PLANT_ROWS; row++) {
      const z = -FIELD_RADIUS + row * spacing + spacing / 2;
      const y = ((z + half) / (2 * half)) * size;
      const gradient = ctx.createLinearGradient(0, y - 10, 0, y + 10);
      gradient.addColorStop(0, "rgba(40,26,14,0)");
      gradient.addColorStop(0.5, "rgba(40,26,14,0.55)");
      gradient.addColorStop(1, "rgba(40,26,14,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, y - 10, size, 20);
    }
    const random = mulberry32(11);
    for (let i = 0; i < 9000; i++) {
      const shade = 70 + Math.floor(random() * 60);
      ctx.fillStyle = `rgba(${shade + 30},${shade},${Math.floor(shade * 0.6)},0.35)`;
      ctx.fillRect(random() * size, random() * size, 2, 2);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, []);
}

function IchuGrass() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => {
    const g = new THREE.ConeGeometry(0.12, 0.7, 5);
    g.translate(0, 0.35, 0);
    return g;
  }, []);
  const matrices = useMemo(() => {
    const random = mulberry32(23);
    const dummy = new THREE.Object3D();
    const list: THREE.Matrix4[] = [];
    while (list.length < GRASS_TUFTS) {
      const angle = random() * Math.PI * 2;
      const r = FIELD_RADIUS + 4 + random() * 45;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const s = 0.6 + random() * 0.9;
      dummy.position.set(x, terrainHeight(x, z), z);
      dummy.rotation.set((random() - 0.5) * 0.3, random() * Math.PI, (random() - 0.5) * 0.3);
      dummy.scale.set(s, s * (0.8 + random() * 0.6), s);
      dummy.updateMatrix();
      list.push(dummy.matrix.clone());
    }
    return list;
  }, []);
  const ready = useRef(false);
  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh || ready.current) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    ready.current = true;
  });
  return (
    <instancedMesh ref={meshRef} args={[geometry, undefined, GRASS_TUFTS]} castShadow receiveShadow>
      <meshStandardMaterial color="#cdb36a" roughness={1} flatShading />
    </instancedMesh>
  );
}

function AndeanPeaks() {
  const peaks = useMemo(() => {
    const random = mulberry32(5);
    return Array.from({ length: PEAKS }, (_, i) => {
      const angle = (i / PEAKS) * Math.PI * 2 + random() * 0.25;
      const distance = 240 + random() * 50;
      const height = 26 + random() * 26;
      const radius = 40 + random() * 22;
      return {
        x: Math.cos(angle) * distance,
        z: Math.sin(angle) * distance,
        height,
        radius,
        tone: random(),
        spin: random() * Math.PI,
      };
    });
  }, []);
  return (
    <group>
      {peaks.map((p, i) => {
        const capHeight = p.height * 0.32;
        const capRadius = p.radius * 0.32;
        const baseY = terrainHeight(p.x, p.z) - 2;
        return (
          <group key={i} position={[p.x, baseY, p.z]} rotation={[0, p.spin, 0]}>
            <mesh position={[0, p.height / 2, 0]}>
              <coneGeometry args={[p.radius, p.height, 9, 1]} />
              <meshStandardMaterial color={p.tone > 0.5 ? "#8f8e95" : "#7f7d86"} roughness={1} flatShading />
            </mesh>
            <mesh position={[0, p.height - capHeight / 2 + 0.05, 0]}>
              <coneGeometry args={[capRadius * 1.04, capHeight, 9, 1]} />
              <meshStandardMaterial color="#f4f7fb" roughness={0.6} flatShading />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

interface LandscapeProps {
  seasonal: Seasonal | undefined;
  frost: FrostEvent | null | undefined;
}

/** Ground, parcel, peaks, sky, fog and weather-aware lights. */
export function Landscape({ seasonal, frost }: LandscapeProps) {
  const terrain = useTerrainGeometry();
  const furrows = useFurrowTexture();
  const terrainMaterial = useRef<THREE.MeshStandardMaterial>(null);
  const parcelMaterial = useRef<THREE.MeshStandardMaterial>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);

  useFrame(() => {
    const frostNow = frostLevel(playback.time, frost);
    const rain = rainIntensity(playback.time, seasonal);
    for (const material of [terrainMaterial.current, parcelMaterial.current]) {
      if (material) material.emissiveIntensity = 0.4 * frostNow;
    }
    if (sun.current) sun.current.intensity = 2.1 * (1 - 0.45 * rain);
    if (hemi.current) hemi.current.intensity = 0.75 * (1 - 0.25 * rain);
  });

  const parcelSize = 2 * (FIELD_RADIUS + PARCEL_MARGIN);
  return (
    <>
      <Sky distance={450000} sunPosition={[80, 45, 50]} turbidity={1.6} rayleigh={0.45} mieCoefficient={0.004} mieDirectionalG={0.85} />
      <fog attach="fog" args={["#cddff0", 60, 330]} />
      <hemisphereLight ref={hemi} args={["#e3f0ff", "#8a6f4d", 0.75]} />
      <directionalLight
        ref={sun}
        position={[18, 24, 12]}
        intensity={2.1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0004}
      />
      <mesh geometry={terrain} receiveShadow>
        <meshStandardMaterial ref={terrainMaterial} vertexColors roughness={1} emissive="#ffffff" emissiveIntensity={0} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <planeGeometry args={[parcelSize, parcelSize]} />
        <meshStandardMaterial ref={parcelMaterial} map={furrows} roughness={1} emissive="#ffffff" emissiveIntensity={0} />
      </mesh>
      <IchuGrass />
      <AndeanPeaks />
    </>
  );
}
