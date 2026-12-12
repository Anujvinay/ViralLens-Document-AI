'use client';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/workspace';

export function ThemeSegmented({ mode, setMode }: { mode: ThemeMode; setMode: (m: ThemeMode) => void }) {
  const options: Array<{ id: ThemeMode; label: string; Icon: typeof Sun }> = [
    { id: 'light', label: 'Light', Icon: Sun },
    { id: 'dark', label: 'Dark', Icon: Moon },
    { id: 'system', label: 'System', Icon: Monitor }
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

export function ThemeCycleButton({
  mode,
  setMode,
  resolved
}: {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  resolved: 'light' | 'dark';
}) {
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
      {mode === 'system' ? (
        <Monitor size={16} strokeWidth={1.5} />
      ) : resolved === 'dark' ? (
        <Moon size={16} strokeWidth={1.5} />
      ) : (
        <Sun size={16} strokeWidth={1.5} />
      )}
    </button>
  );
}
