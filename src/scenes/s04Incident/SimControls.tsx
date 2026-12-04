import { Gauge as GaugeIcon, RotateCcw, Sparkles } from 'lucide-react';
import { INITIAL_MONITORING_POINTS } from '../../data/points';
import { useSimStore } from '../../sim/store';

/**
 * Manual incident controls for the recording. Scripted playback belongs to a
 * later phase; these buttons call the same store actions the timeline will use.
 */
export function SimControls() {
  const bumpFill = useSimStore((state) => state.bumpFill);
  const setFill = useSimStore((state) => state.setFill);
  const resetFill =
    INITIAL_MONITORING_POINTS.find((point) => point.id === 'tps3r-1')?.fillPct ?? 60;

  return (
    <section
      data-testid="sim-controls"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
      aria-label="Kontrol simulasi manual"
    >
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text)]">
        <GaugeIcon className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
        Kontrol manual
      </span>

      <button
        type="button"
        data-testid="sim-bump-10"
        onClick={() => bumpFill('tps3r-1', 10)}
        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]"
      >
        <Sparkles className="h-3 w-3 text-[var(--warn)]" aria-hidden="true" />
        Isi TPS3R 1 (+10%)
      </button>

      <button
        type="button"
        data-testid="sim-set-90"
        onClick={() => setFill('tps3r-1', 90)}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]"
      >
        Set 90%
      </button>

      <button
        type="button"
        data-testid="sim-reset-points"
        onClick={() => setFill('tps3r-1', resetFill)}
        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
      >
        <RotateCcw className="h-3 w-3" aria-hidden="true" />
        Reset titik
      </button>

      <span className="ml-auto text-[10px] text-[var(--text-muted)]">
        Manual · Data ilustrasi
      </span>
    </section>
  );
}
