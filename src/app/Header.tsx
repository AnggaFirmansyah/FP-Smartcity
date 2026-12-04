import { EyeOff, MonitorPlay, Moon, Sun } from 'lucide-react';
import { formatSimTime } from '../sim/clock';
import { useSimStore } from '../sim/store';
import type { Theme } from './theme';

interface HeaderProps {
  theme: Theme;
  demoMode: boolean;
  onToggleTheme: () => void;
  onToggleDemoMode: () => void;
  onToggleCleanMode: () => void;
}

export function Header({
  theme,
  demoMode,
  onToggleTheme,
  onToggleDemoMode,
  onToggleCleanMode,
}: HeaderProps) {
  const simMinutes = useSimStore((s) => s.clock.simMinutes);
  const speed = useSimStore((s) => s.clock.speed);
  const running = useSimStore((s) => s.clock.running);
  const role = useSimStore((s) => s.role);

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-2.5">
      <div className="flex items-center gap-3">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent)]"
          aria-hidden="true"
        />
        <span className="text-base font-semibold tracking-tight text-[var(--text)]">
          SmartWaste Hybrid · Kota Yogyakarta
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className="tabular-nums inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-sm text-[var(--text)]"
          title="Jam simulasi"
        >
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              running ? 'bg-[var(--ok)]' : 'bg-[var(--text-muted)]'
            }`}
            aria-hidden="true"
          />
          {formatSimTime(simMinutes)}
          <span className="text-xs text-[var(--text-muted)]">({speed}x)</span>
        </span>

        <span className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
          {role}
        </span>

        <button
          type="button"
          onClick={onToggleDemoMode}
          aria-pressed={demoMode}
          title="Mode demo (D)"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm font-medium transition-colors ${
            demoMode
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]'
              : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--accent)]'
          }`}
        >
          <MonitorPlay className="h-4 w-4" aria-hidden="true" />
          <span>Demo</span>
        </button>

        <button
          type="button"
          onClick={onToggleCleanMode}
          title="Sembunyikan chrome (H)"
          aria-label="Sembunyikan chrome"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]"
        >
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title="Ganti tema (T)"
          aria-label={theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-4 w-4" aria-hidden="true" />
              <span>Terang</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4" aria-hidden="true" />
              <span>Gelap</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
