'use client';
import type Lenis from 'lenis';
/** the single Lenis instance (created by <SmoothScroll/>) so the intro / buttons can start, stop and scroll it */
export const lenisRef: { current: Lenis | null } = { current: null };
