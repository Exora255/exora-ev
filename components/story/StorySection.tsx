'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import { TOTAL } from '@/lib/shots';
import { setState } from '@/lib/store';
import StoryOverlay from './StoryOverlay';

const StoryCanvas = dynamic(() => import('./StoryCanvas'), { ssr: false });

export default function StorySection({ low }: { low: boolean | null }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {          // stop rendering the 3D story once it has scrolled away
    const io = new IntersectionObserver(([e]) => setState({ storyActive: e.isIntersecting }), { rootMargin: '10% 0px' });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <section id="story" ref={ref} style={{ height: `${Math.round(TOTAL * 95 + 100)}vh` }}>
      <div className="sticky">
        {low !== null && <StoryCanvas low={low} />}
        <StoryOverlay />
      </div>
    </section>
  );
}
