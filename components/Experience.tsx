'use client';
import dynamic from 'next/dynamic';
import { Component, type ReactNode, useEffect, useState } from 'react';
import { TOTAL } from '@/lib/shots';
import { detectQuality } from '@/lib/quality';
import { setState, state, useStore } from '@/lib/store';
import { lenisRef } from '@/lib/lenis';
import Intro from './Intro';
import Overlay from './Overlay';
import SmoothScroll from './SmoothScroll';
import Site from './Site';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function Experience() {
  const [low, setLow] = useState<boolean | null>(null);
  const webglFailed = useStore('webglFailed');

  useEffect(() => {
    const q = detectQuality();
    setLow(q.low);
    setState({ low: q.low, webglFailed: !q.webgl });
  }, []);

  useEffect(() => {
    if (!webglFailed) return;
    document.documentElement.classList.remove('locked');
    document.documentElement.classList.add('in-site');
    state.progress = 1;
    setState({ ready: true, entered: true, site: true });
    requestAnimationFrame(() => {
      lenisRef.current?.start();
      window.scrollTo(0, 0);
    });
  }, [webglFailed]);

  return (
    <>
      {!webglFailed && (
        <div className="stage">
          {low !== null && (
            <SceneBoundary onFail={() => setState({ webglFailed: true })}>
              <Scene low={low} />
            </SceneBoundary>
          )}
        </div>
      )}
      <SmoothScroll />
      {!webglFailed && <Overlay />}
      {!webglFailed && <Intro />}
      {/* scroll length: one viewport per unit of the camera timeline (0 when falling back to 2D site) */}
      <div className="scroller" style={{ height: webglFailed ? '0px' : `${Math.round(TOTAL * 85 + 100)}vh` }} aria-hidden />
      <Site />
    </>
  );
}
