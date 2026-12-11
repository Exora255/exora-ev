/** ?q=low / ?q=high override; otherwise small screens and weak CPUs get the light mode. */
export function detectLow() {
  if (typeof window === 'undefined') return false;
  const q = new URLSearchParams(location.search).get('q');
  if (q === 'low') return true;
  if (q === 'high') return false;
  return window.innerWidth < 800 || (navigator.hardwareConcurrency || 8) <= 4;
}
