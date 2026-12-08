/**
 * 3D phase-space scene: the (B, P, E) trajectory of the precomputed
 * scenario solution, a moving marker at the current playback time, and
 * the autonomous-model equilibria (filled sphere = stable, wireframe =
 * unstable).
 *
 * IMPORTANT: scenes never solve ODEs — this file only replays the
 * precomputed solution and normalizes axes for readability.
 */

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { sampleSolutionAt } from "../core/compare";
import type { Equilibrium } from "../core/equilibria";
import type { Solution } from "../core/solvers";
import { advancePlayback, playback } from "./playback";

/** Side of the normalized phase-space box. */
const BOX = 6;

/** Formats an axis maximum for the real-scale label. */
function formatMax(value: number): string {
  if (value >= 100) return value.toFixed(0);
  if (value >= 10) return value.toFixed(1);
  return value.toPrecision(2);
}

interface PhaseContentProps {
  solution: Solution;
  equilibria: Equilibrium[];
}

function PhaseContent({ solution, equilibria }: PhaseContentProps) {
  const markerRef = useRef<THREE.Mesh>(null);

  // Axis bounds from the trajectory itself (replay data, not ODE work).
  const bounds = useMemo(() => {
    const max = [0, 0, 0];
    for (const state of solution.y) {
      for (let k = 0; k < 3; k++) {
        if (state[k] > max[k]) max[k] = state[k];
      }
    }
    return { B: Math.max(max[0], 1e-9), P: Math.max(max[1], 1e-9), E: Math.max(max[2], 1e-9) };
  }, [solution]);

  /** Maps model units to the normalized box, origin at one corner. */
  const toScene = useMemo(() => {
    return ([b, p, e]: [number, number, number]): [number, number, number] => [
      (b / bounds.B) * BOX - BOX / 2,
      (p / bounds.P) * BOX - BOX / 2,
      (e / bounds.E) * BOX - BOX / 2,
    ];
  }, [bounds]);

  // Full trajectory as a decimated polyline.
  const trajectory = useMemo(() => {
    const stride = Math.max(1, Math.floor(solution.t.length / 800));
    const points: [number, number, number][] = [];
    for (let i = 0; i < solution.t.length; i += stride) {
      points.push(toScene(solution.y[i] as [number, number, number]));
    }
    return points;
  }, [solution, toScene]);

  // Moving marker: current playback state.
  useFrame((_, delta) => {
    advancePlayback(delta);
    if (!markerRef.current) return;
    const state = sampleSolutionAt(solution, playback.time);
    const [x, y, z] = toScene(state as [number, number, number]);
    markerRef.current.position.set(x, y, z);
  });

  const origin: [number, number, number] = [-BOX / 2, -BOX / 2, -BOX / 2];
  const axisB: [number, number, number] = [BOX / 2, -BOX / 2, -BOX / 2];
  const axisP: [number, number, number] = [-BOX / 2, BOX / 2, -BOX / 2];
  const axisE: [number, number, number] = [-BOX / 2, -BOX / 2, BOX / 2];

  return (
    <>
      {/* Axes along three edges of the box. */}
      <Line points={[origin, axisB]} color="#333333" lineWidth={2} />
      <Line points={[origin, axisP]} color="#333333" lineWidth={2} />
      <Line points={[origin, axisE]} color="#333333" lineWidth={2} />

      {/* Axis labels with the real (unnormalized) scale. */}
      <Html position={[BOX / 2, -BOX / 2 - 0.4, -BOX / 2]} center>
        <div style={labelStyle}>
          B: 0–{formatMax(bounds.B)} g/planta
        </div>
      </Html>
      <Html position={[-BOX / 2 - 0.4, BOX / 2, -BOX / 2]} center>
        <div style={labelStyle}>
          P: 0–{formatMax(bounds.P)} larvas/planta
        </div>
      </Html>
      <Html position={[-BOX / 2, -BOX / 2, BOX / 2 + 0.4]} center>
        <div style={labelStyle}>
          E: 0–{formatMax(bounds.E)} parasitoides/planta
        </div>
      </Html>

      {/* Full trajectory and moving marker. */}
      <Line points={trajectory} color="#7b1fa2" lineWidth={2} />
      <mesh ref={markerRef}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial color="#e65100" emissive="#e65100" emissiveIntensity={0.4} />
      </mesh>

      {/* Autonomous-model equilibria: filled = stable, wireframe = unstable. */}
      {equilibria.map((eq) => {
        const position = toScene(eq.point);
        return (
          <group key={eq.label} position={position}>
            <mesh>
              <sphereGeometry args={[0.09, 12, 12]} />
              {eq.stable ? (
                <meshStandardMaterial color="#2e7d32" />
              ) : (
                <meshBasicMaterial color="#c62828" wireframe />
              )}
            </mesh>
            <Html position={[0, 0.25, 0]} center>
              <div style={{ ...labelStyle, color: eq.stable ? "#2e7d32" : "#c62828" }}>
                {eq.label}
              </div>
            </Html>
          </group>
        );
      })}

      <OrbitControls />
    </>
  );
}

const labelStyle: React.CSSProperties = {
  background: "rgba(255, 255, 255, 0.8)",
  padding: "2px 6px",
  borderRadius: 4,
  fontSize: 11,
  fontFamily: "system-ui, sans-serif",
  whiteSpace: "nowrap",
  color: "#333",
};

/** Full 3D canvas for the phase space. */
export function PhaseSpaceScene({ solution, equilibria }: PhaseContentProps) {
  return (
    <Canvas camera={{ position: [9, 7, 11], fov: 50 }}>
      <color attach="background" args={["#f2ecf7"]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[8, 12, 6]} intensity={0.9} />
      <PhaseContent solution={solution} equilibria={equilibria} />
    </Canvas>
  );
}
