'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { TOTAL } from '@/lib/shots';
import { detectLow } from '@/lib/quality';
import { setState } from '@/lib/store';
import Intro from './Intro';
import Overlay from './Overlay';
import SmoothScroll from './SmoothScroll';
import Site from './Site';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

export default function Experience() {
  const [low, setLow] = useState<boolean | null>(null);
  useEffect(() => { const l = detectLow(); setLow(l); setState({ low: l }); }, []);

  return (
    <>
      <div className="stage">{low !== null && <Scene low={low} />}</div>
      <SmoothScroll />
      <Overlay />
      <Intro />
      {/* scroll length: one viewport per unit of the camera timeline */}
      <div className="scroller" style={{ height: `${Math.round(TOTAL * 85 + 100)}vh` }} aria-hidden />
      <Site />
    </>
  );
}
