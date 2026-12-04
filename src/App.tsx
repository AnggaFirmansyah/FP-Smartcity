import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DemoNavigator } from './app/DemoNavigator';
import { Header } from './app/Header';
import { applyTheme, getInitialTheme, type Theme } from './app/theme';
import { useHotkeys } from './app/useHotkeys';
import { PlaceholderScene } from './scenes/PlaceholderScene';
import { getSceneById, SCENES } from './scenes/registry';
import { S03Dashboard } from './scenes/s03Dashboard/S03Dashboard';
import { S04Incident } from './scenes/s04Incident/S04Incident';
import { S05Officer } from './scenes/s05Officer/S05Officer';
import { S06Resident } from './scenes/s06Resident/S06Resident';
import { useSimStore } from './sim/store';

const SPEED_STEPS = [0.5, 1, 2, 4, 8] as const;

function getInitialSceneId(): string {
  const params = new URLSearchParams(window.location.search);
  return getSceneById(params.get('scene')).id;
}

export function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [activeSceneId, setActiveSceneId] = useState<string>(getInitialSceneId);
  const [demoMode, setDemoMode] = useState<boolean>(true);
  const [cleanMode, setCleanMode] = useState<boolean>(false);

  const running = useSimStore((s) => s.clock.running);
  const speed = useSimStore((s) => s.clock.speed);
  const hasFillTransition = useSimStore((s) =>
    s.points.some((point) => point.targetFill !== null),
  );
  const tick = useSimStore((s) => s.tick);
  const setClockRunning = useSimStore((s) => s.setClockRunning);
  const setClockSpeed = useSimStore((s) => s.setClockSpeed);
  const resetSim = useSimStore((s) => s.resetSim);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Direct links such as ?scene=s05 must start from the scene snapshot too.
  useEffect(() => {
    resetSim(getSceneById(getInitialSceneId()).initialSnapshot);
  }, [resetSim]);

  useEffect(() => {
    if (!running && !hasFillTransition) return;
    const timer = window.setInterval(() => {
      // A check-in transition must finish even while the clock is paused.
      tick(hasFillTransition && !running ? 0 : 1);
    }, 500);
    return () => window.clearInterval(timer);
  }, [hasFillTransition, running, tick]);

  const activeScene = getSceneById(activeSceneId);
  const activeIndex = SCENES.findIndex((s) => s.id === activeScene.id);

  const selectScene = useCallback(
    (id: string) => {
      const next = getSceneById(id);
      setActiveSceneId(next.id);
      resetSim(next.initialSnapshot);
    },
    [resetSim],
  );

  const selectSceneIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= SCENES.length) return;
      selectScene(SCENES[index].id);
    },
    [selectScene],
  );

  const stepSpeed = useCallback(
    (dir: -1 | 1) => {
      const idx = SPEED_STEPS.findIndex((s) => s >= speed);
      const current = idx === -1 ? 1 : idx;
      const next = Math.max(0, Math.min(SPEED_STEPS.length - 1, current + dir));
      setClockSpeed(SPEED_STEPS[next]);
    },
    [speed, setClockSpeed],
  );

  const hotkeyHandlers = useMemo(
    () => ({
      onSelectSceneIndex: selectSceneIndex,
      onPrevScene: () => selectSceneIndex((activeIndex - 1 + SCENES.length) % SCENES.length),
      onNextScene: () => selectSceneIndex((activeIndex + 1) % SCENES.length),
      onResetScene: () => resetSim(activeScene.initialSnapshot),
      onToggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
      onToggleCleanMode: () => setCleanMode((prev) => !prev),
      onToggleDemoMode: () => setDemoMode((prev) => !prev),
      onTogglePlay: () => setClockRunning(!running),
      onSpeedDown: () => stepSpeed(-1),
      onSpeedUp: () => stepSpeed(1),
    }),
    [activeIndex, activeScene.initialSnapshot, resetSim, running, selectSceneIndex, setClockRunning, stepSpeed],
  );

  useHotkeys(hotkeyHandlers);

  return (
    <MotionConfig reducedMotion={demoMode ? 'never' : 'user'}>
      <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
        {!cleanMode && (
          <Header
            theme={theme}
            demoMode={demoMode}
            onToggleTheme={hotkeyHandlers.onToggleTheme}
            onToggleDemoMode={hotkeyHandlers.onToggleDemoMode}
            onToggleCleanMode={hotkeyHandlers.onToggleCleanMode}
          />
        )}

        {!cleanMode && demoMode && (
          <DemoNavigator
            scenes={SCENES}
            activeScene={activeScene}
            running={running}
            speed={speed}
            onSelectScene={selectScene}
            onPrev={hotkeyHandlers.onPrevScene}
            onNext={hotkeyHandlers.onNextScene}
            onReset={hotkeyHandlers.onResetScene}
            onTogglePlay={hotkeyHandlers.onTogglePlay}
            onSpeedDown={hotkeyHandlers.onSpeedDown}
            onSpeedUp={hotkeyHandlers.onSpeedUp}
          />
        )}

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden p-4 lg:p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeScene.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="flex min-h-0 flex-1 flex-col"
            >
              {activeScene.id === 's03' ? (
                <S03Dashboard theme={theme} cleanMode={cleanMode} demoMode={demoMode} />
              ) : activeScene.id === 's04' ? (
                <S04Incident theme={theme} cleanMode={cleanMode} demoMode={demoMode} />
              ) : activeScene.id === 's05' ? (
                <S05Officer theme={theme} cleanMode={cleanMode} demoMode={demoMode} />
              ) : activeScene.id === 's06' ? (
                <S06Resident theme={theme} cleanMode={cleanMode} demoMode={demoMode} />
              ) : (
                <div className="flex flex-1 items-center justify-center">
                  <PlaceholderScene scene={activeScene} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {!cleanMode && (
          <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-5 py-2 text-center text-xs text-[var(--text-muted)]">
            Prototipe simulasi · data ilustrasi · Kelompok 29 · Batas administrasi: GADM (gadm.org), pemakaian akademik (via indonesia-geojson-archive, MIT) · Peta dasar opsional © OpenStreetMap contributors
          </footer>
        )}
      </div>
    </MotionConfig>
  );
}
