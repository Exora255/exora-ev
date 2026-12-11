'use client';
import { useEffect, useState } from 'react';
import { detectLow } from '@/lib/quality';
import { setState } from '@/lib/store';
import Intro from './Intro';
import Header from './Header';
import SmoothScroll from './SmoothScroll';
import StorySection from './story/StorySection';
import Method from './Method';
import Projects from './Projects';
import Configurator from './config/Configurator';
import Contact from './Contact';

export default function Experience() {
  const [low, setLow] = useState<boolean | null>(null);
  useEffect(() => { const l = detectLow(); setLow(l); setState({ low: l }); }, []);
  return (
    <>
      <SmoothScroll />
      <Header />
      <main>
        <StorySection low={low} />
        <Method />
        <Projects />
        <Configurator low={low} />
        <Contact />
      </main>
      <Intro />
    </>
  );
}
