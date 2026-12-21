'use client';
import dynamic from 'next/dynamic';
import { Component, type ReactNode, useEffect } from 'react';
import { TOTAL } from '@/lib/shots';
import { setState, state, useStore } from '@/lib/store';
import { lenisRef } from '@/lib/lenis';
import Intro from './Intro';
import Overlay from './Overlay';
import SmoothScroll from './SmoothScroll';
import Site from './Site';
import ChatBot from './ChatBot';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function Experience() {
  const webglFailed = useStore('webglFailed');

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
          <SceneBoundary onFail={() => setState({ webglFailed: true })}>
            <Scene />
          </SceneBoundary>
        </div>
      )}
      <SmoothScroll />
      {!webglFailed && <Overlay />}
      {!webglFailed && <Intro />}
      {/* scroll length: one viewport per unit of the camera timeline (0 when falling back to 2D site) */}
      <div className="scroller" style={{ height: webglFailed ? '0px' : `${Math.round(TOTAL * 85 + 100)}vh` }} aria-hidden />
      <Site />
      <ChatBot />
    </>
  );
}
