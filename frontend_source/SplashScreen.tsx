import { useEffect } from 'react';
import BrandMark from './BrandMark';

export default function SplashScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(onDone, reduced ? 300 : 1000);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="brand-splash" role="status" aria-label="Platon загружается">
      <div className="brand-splash__lockup" aria-hidden="true">
        <BrandMark className="brand-splash__mark" />
        <div className="brand-splash__wordmark">platon<span>.</span></div>
      </div>
    </div>
  );
}
