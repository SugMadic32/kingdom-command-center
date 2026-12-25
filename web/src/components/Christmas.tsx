import { useEffect, useMemo, useState } from 'react';
import { Gift, Snowflake, X } from 'lucide-react';
import { t } from '../lib/i18n';

/**
 * Christmas theme: on only on 25 December (each visitor's own local date),
 * off by itself at midnight. Add ?xmas=1 to any page URL to preview it on another day.
 */
export function isChristmas(now = new Date()) {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('xmas') === '1') return true;
  return now.getMonth() === 11 && now.getDate() === 25;
}

function store(key: string, value?: string) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch { /* storage blocked */ }
  return null;
}

export function useChristmas() {
  const [on, setOn] = useState(isChristmas());
  useEffect(() => {
    // Re-check every minute so the theme turns off at midnight without a reload
    const id = setInterval(() => setOn(isChristmas()), 60_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('xmas', on);
  }, [on]);
  return on;
}

const year = new Date().getFullYear();

export function ChristmasBanner() {
  const [hidden, setHidden] = useState(store(`xmas-banner-${year}`) === 'hidden');
  if (hidden) return null;
  return (
    <div className="xmas-banner" role="status">
      <Gift size={20} aria-hidden className="xmas-banner-icon" />
      <div>
        <b>{t('Merry Christmas, Kingdom!')}</b>
        <span>{t('Thank you for building, rallying and planning together this year.')}</span>
      </div>
      <button className="icon-btn" onClick={() => { store(`xmas-banner-${year}`, 'hidden'); setHidden(true); }} aria-label={t('Close')}><X size={16} /></button>
    </div>
  );
}

/** Snow on/off button for the top bar. */
export function SnowToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={`icon-btn snow-toggle ${on ? 'active' : ''}`} onClick={() => onChange(!on)}
      aria-pressed={on} aria-label={on ? t('Turn snow off') : t('Turn snow on')} title={on ? t('Turn snow off') : t('Turn snow on')}>
      <Snowflake size={18} />
    </button>
  );
}

export function useSnowSetting(): [boolean, (v: boolean) => void] {
  const [snow, setSnow] = useState(store('xmas-snow') !== 'off');
  return [snow, (v) => { store('xmas-snow', v ? 'on' : 'off'); setSnow(v); }];
}

/** Light CSS snowfall. Paused for people who ask their device for less motion. */
export function Snowfall() {
  const flakes = useMemo(() => Array.from({ length: 36 }, (_, i) => ({
    left: Math.random() * 100,
    size: 3 + Math.random() * 5,
    duration: 9 + Math.random() * 10,
    delay: -Math.random() * 18,
    drift: (Math.random() - 0.5) * 80,
    opacity: 0.35 + Math.random() * 0.5,
    key: i,
  })), []);
  return (
    <div className="snowfall" aria-hidden>
      {flakes.map((f) => (
        <span key={f.key} style={{
          left: `${f.left}%`, width: f.size, height: f.size, opacity: f.opacity,
          animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`,
          ['--drift' as string]: `${f.drift}px`,
        }} />
      ))}
    </div>
  );
}
