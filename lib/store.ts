'use client';
import { useSyncExternalStore } from 'react';

/** Shared, mutable experience state. 3D code reads it every frame; React UI subscribes to changes. */
export const state = {
  progress: 0,          // 0..1 smooth-scroll progress (written by Lenis)
  entered: false,       // intro gate passed
  loaded: false,        // GLB ready
  free: false,          // free exploration (OrbitControls)
  sound: false,
  low: false,           // light quality mode
  storyActive: true,    // story canvas visible on screen
  auto: 0,              // auto-drawn share of the plan after entering
};

type Key = keyof typeof state;
const listeners = new Set<() => void>();
let version = 0;

export function setState(patch: Partial<typeof state>) {
  Object.assign(state, patch);
  version++;
  listeners.forEach((l) => l());
}

/** Subscribe a component to one field (progress is intentionally excluded: read it in rAF instead). */
export function useStore<K extends Exclude<Key, 'progress'>>(key: K): (typeof state)[K] {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => state[key],
    () => state[key],
  );
}

export const getVersion = () => version;
