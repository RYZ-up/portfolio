import { lazy, Suspense, useEffect } from 'react';
import { Hero } from '@/components/site/hero.jsx';
import { SitePage } from '@/components/site/site-shell.jsx';
import { ProjectsSection } from '@/components/site/projects-section.jsx';
import { KeyboardSection, useDesktop } from '@/components/site/skills-section.jsx';

// Below-the-fold sections ship as their own chunks, fetched as soon as the browser is idle
// so they are ready before anyone scrolls there. Until then an empty section with the same
// id keeps anchor links (#faq, #ia…) working.
const loaders = {
  signal: () => import('@/components/site/signal-section.jsx'),
  activite: () => import('@/components/site/activity-section.jsx'),
  ia: () => import('@/components/site/chat-section.jsx').then(mod => ({ default: mod.ChatSection })),
  faq: () => import('@/components/site/faq-section.jsx')
};
const SignalSection = lazy(loaders.signal);
const ActivitySection = lazy(loaders.activite);
const ChatSection = lazy(loaders.ia);
const FaqSection = lazy(loaders.faq);

function Deferred({ id, children }) {
  return <Suspense fallback={<section id={id} className="min-h-[70vh] scroll-mt-20" />}>{children}</Suspense>;
}

export default function App() {
  // Phones (< 768 px) get neither the keyboard nor the wave monitor, and never download them.
  const desktop = useDesktop();

  useEffect(() => {
    const preload = () => Object.entries(loaders).forEach(([id, load]) => (desktop || id !== 'signal') && load());
    if ('requestIdleCallback' in window) {
      const id = requestIdleCallback(preload, { timeout: 2500 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(preload, 1200);
    return () => clearTimeout(id);
  }, [desktop]);

  return (
    <SitePage>
      <Hero />
      <ProjectsSection />
      {desktop && <KeyboardSection />}
      {desktop && (
        <Deferred id="signal">
          <SignalSection />
        </Deferred>
      )}
      <Deferred id="activite">
        <ActivitySection />
      </Deferred>
      <Deferred id="ia">
        <ChatSection />
      </Deferred>
      <Deferred id="faq">
        <FaqSection />
      </Deferred>
    </SitePage>
  );
}
