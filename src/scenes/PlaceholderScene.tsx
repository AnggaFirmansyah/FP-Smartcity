import type { SceneMeta } from './registry';

interface PlaceholderSceneProps {
  scene: SceneMeta;
}

export function PlaceholderScene({ scene }: PlaceholderSceneProps) {
  return (
    <section
      aria-label={`Scene ${scene.number}: ${scene.title}`}
      className="mx-auto flex w-full max-w-4xl flex-col gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-sm font-medium text-[var(--accent)]">
          Scene {String(scene.number).padStart(2, '0')} · Narator {scene.narrator}
        </span>
        <span className="text-sm text-[var(--text-muted)]">Data ilustrasi</span>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">
        {scene.title}
      </h1>
      <p className="text-[var(--text-muted)]">
        Placeholder fondasi Phase 0 untuk {scene.id}. Konten interaktif akan dibangun pada fase berikutnya.
      </p>
    </section>
  );
}
