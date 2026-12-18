export type QualityInfo = { low: boolean; webgl: boolean };

const WEAK_GPU = /swiftshader|llvmpipe|softpipe|software|basic render|intel.*(hd|uhd) graphics|gma |mali-4|mali-t|adreno \(tm\) [34]|adreno \(tm\) 50|powervr/i;

/** ?q=low / ?q=high override; otherwise detect weak CPUs, low RAM, small screens, and slow/integrated/software GPUs. */
export function detectQuality(): QualityInfo {
  if (typeof window === 'undefined') return { low: false, webgl: true };
  const q = new URLSearchParams(location.search).get('q');
  let webgl = true;
  let slowGpu = false;
  try {
    const c = document.createElement('canvas');
    c.width = 1; c.height = 1;
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) {
      webgl = false;
      slowGpu = true;
    } else {
      const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      if (maxTex && maxTex < 8192) slowGpu = true;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        if (WEAK_GPU.test(renderer)) slowGpu = true;
      }
      if (!slowGpu) {
        const c2 = document.createElement('canvas');
        const fast = c2.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) || c2.getContext('webgl', { failIfMajorPerformanceCaveat: true });
        if (!fast) slowGpu = true;
        else (fast as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    webgl = false;
    slowGpu = true;
  }
  if (q === 'low') return { low: true, webgl };
  if (q === 'high') return { low: false, webgl };
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const low =
    !webgl ||
    slowGpu ||
    window.innerWidth < 800 ||
    (navigator.hardwareConcurrency || 8) <= 4 ||
    (typeof mem === 'number' && mem <= 4);
  return { low, webgl };
}

export function detectLow() {
  return detectQuality().low;
}
