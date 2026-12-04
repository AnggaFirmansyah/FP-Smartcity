import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import type { SceneMeta } from '../scenes/registry';

interface DemoNavigatorProps {
  scenes: readonly SceneMeta[];
  activeScene: SceneMeta;
  running: boolean;
  speed: number;
  onSelectScene: (id: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onReset: () => void;
  onTogglePlay: () => void;
  onSpeedDown: () => void;
  onSpeedUp: () => void;
}

export function DemoNavigator({
  scenes,
  activeScene,
  running,
  speed,
  onSelectScene,
  onPrev,
  onNext,
  onReset,
  onTogglePlay,
  onSpeedDown,
  onSpeedUp,
}: DemoNavigatorProps) {
  return (
    <nav
      aria-label="Navigator demo"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-5 py-2"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Scene sebelumnya"
          title="Sebelumnya (Panah kiri)"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        {scenes.map((scene) => {
          const active = scene.id === activeScene.id;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => onSelectScene(scene.id)}
              aria-current={active ? 'page' : undefined}
              title={`Scene ${scene.number}: ${scene.title} (Narator ${scene.narrator})`}
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--bg)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span className="tabular-nums">{String(scene.number).padStart(2, '0')}</span>
              <span className="opacity-80">{scene.narrator}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onNext}
          aria-label="Scene berikutnya"
          title="Berikutnya (Panah kanan)"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePlay}
          title="Putar/Jeda simulasi (Space)"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
        >
          {running ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Jeda</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Putar</span>
            </>
          )}
        </button>

        <div className="inline-flex h-8 items-center overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          <button
            type="button"
            onClick={onSpeedDown}
            aria-label="Perlambat simulasi"
            title="Perlambat ([)"
            className="px-2 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            [
          </button>
          <span className="tabular-nums px-1.5 text-xs font-medium text-[var(--text)]">
            {speed}x
          </span>
          <button
            type="button"
            onClick={onSpeedUp}
            aria-label="Percepat simulasi"
            title="Percepat (])"
            className="px-2 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            ]
          </button>
        </div>

        <button
          type="button"
          onClick={onReset}
          title="Reset scene (R)"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </nav>
  );
}
