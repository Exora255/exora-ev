'use client';
import { useSyncExternalStore } from 'react';

/** Shared, mutable experience state. 3D code reads it every frame; React UI subscribes to changes. */
export const state = {
  progress: 0,          // 0..1 smooth-scroll progress (written by Lenis)
  ready: false,         // model loaded, the loading curtain is lifting
  entered: false,       // "enter" clicked: the scroll is unlocked
  loaded: false,        // GLB ready
  site: false,          // scrolled past the laptop dive: the 2D site covers the window
  free: false,          // free exploration (OrbitControls)
  sound: false,
  low: true,            // unified lightweight rendering mode
  chat: false,          // the assistant's panel is open (its own button, or any "Parlons-en")
  webglFailed: false,   // WebGL unavailable or lost context: fall back cleanly to 2D site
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
