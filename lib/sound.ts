'use client';
/** Generated ambient pad (no audio file): detuned warm oscillators, slow filter breathing, soft gain. */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function startSound() {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 650; filter.Q.value = 0.6;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(filter.frequency); lfo.start();
    // A minor add9 voicing, slightly detuned pairs
    [110, 164.81, 220, 246.94, 329.63].forEach((f, i) => {
      for (const d of [-4, 4]) {
        const o = ctx!.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle';
        o.frequency.value = f; o.detune.value = d;
        const g = ctx!.createGain(); g.gain.value = i < 2 ? 0.05 : 0.018;
        o.connect(g).connect(filter); o.start();
      }
    });
    filter.connect(master).connect(ctx.destination);
  }
  ctx.resume();
  master!.gain.cancelScheduledValues(ctx.currentTime);
  master!.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 2.5);
}

export function stopSound() {
  if (!ctx || !master) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
}
