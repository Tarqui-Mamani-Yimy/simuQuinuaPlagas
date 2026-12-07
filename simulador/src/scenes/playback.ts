/**
 * Shared playback controller for the 3D scenes.
 *
 * The scene code never solves ODEs: the App precomputes a solution and
 * the scenes only read it through this small mutable store while
 * `useFrame` advances the clock. Keeping it outside React state avoids
 * re-rendering the tree on every frame.
 */

export interface PlaybackState {
  /** Current playback time in simulation days. */
  time: number;
  /** Whether the simulation is currently playing. */
  playing: boolean;
  /** Total duration of one playback loop, in simulation days. */
  duration: number;
  /** Days of simulation per real-time second. */
  speed: number;
}

export const playback: PlaybackState = {
  time: 0,
  playing: true,
  duration: 180,
  speed: 10,
};

/** Advances the playback clock; called once per frame from useFrame. */
export function advancePlayback(deltaSeconds: number): void {
  if (!playback.playing) return;
  playback.time += deltaSeconds * playback.speed;
  if (playback.time > playback.duration) {
    playback.time = 0; // loop the campaign
  }
}
