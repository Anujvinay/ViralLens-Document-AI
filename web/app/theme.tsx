'use client';
import {useEffect,useState} from 'react';
import {Monitor,Moon,Sun} from 'lucide-react';

export type ThemeMode = 'system' | 'light' | 'dark';
const STORAGE_KEY = 'vl_theme';

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(mode: ThemeMode) {
  const resolved = resolveTheme(mode);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

export function useThemeMode() {
  const [mode, setMode] = useState<ThemeMode>('system');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let saved: ThemeMode = 'system';
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === 'light' || raw === 'dark' || raw === 'system') saved = raw;
    } catch { return; }
    setMode(saved);
    applyTheme(saved);
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    applyTheme(mode);
    try { localStorage.setItem(STORAGE_KEY, mode); } catch { return; }
    if (mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [mode, mounted]);

  return { mode, setMode, mounted, resolved: mounted ? resolveTheme(mode) : 'light' };
}

export function ThemeSegmented({ mode, setMode }: { mode: ThemeMode; setMode: (m: ThemeMode) => void }) {
  const options: Array<{ id: ThemeMode; label: string; Icon: typeof Sun }> = [
    { id: 'light', label: 'Light', Icon: Sun },
    { id: 'dark', label: 'Dark', Icon: Moon },
    { id: 'system', label: 'System', Icon: Monitor },
  ];
  return (
    <div className="theme-segmented" role="group" aria-label="Theme preference">
      {options.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={mode === id ? 'active' : ''}
          aria-pressed={mode === id}
          title={`${label} theme`}
          onClick={() => setMode(id)}
        >
          <Icon size={14} strokeWidth={1.5} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

export function ThemeCycleButton({ mode, setMode, resolved }: { mode: ThemeMode; setMode: (m: ThemeMode) => void; resolved: 'light' | 'dark' }) {
  const next: ThemeMode = mode === 'system' ? 'light' : mode === 'light' ? 'dark' : 'system';
  const label = `Theme: ${mode} (switch to ${next})`;
  return (
    <button
      type="button"
      className="icon-button theme-cycle"
      aria-label={label}
      title={label}
      onClick={() => setMode(next)}
    >
      {mode === 'system' ? <Monitor size={16} strokeWidth={1.5} /> : resolved === 'dark' ? <Moon size={16} strokeWidth={1.5} /> : <Sun size={16} strokeWidth={1.5} />}
    </button>
  );
}
