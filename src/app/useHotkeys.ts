import { useEffect } from 'react';

export interface HotkeyHandlers {
  onSelectSceneIndex: (index: number) => void;
  onPrevScene: () => void;
  onNextScene: () => void;
  onResetScene: () => void;
  onToggleTheme: () => void;
  onToggleCleanMode: () => void;
  onToggleDemoMode: () => void;
  onTogglePlay: () => void;
  onSpeedDown: () => void;
  onSpeedUp: () => void;
}

export function useHotkeys(handlers: HotkeyHandlers): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key;
      if (key >= '1' && key <= '9') {
        handlers.onSelectSceneIndex(Number(key) - 1);
      } else if (key === '0') {
        handlers.onSelectSceneIndex(9);
      } else if (key === '-') {
        handlers.onSelectSceneIndex(10);
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        handlers.onPrevScene();
      } else if (key === 'ArrowRight') {
        e.preventDefault();
        handlers.onNextScene();
      } else if (key === 'r' || key === 'R') {
        handlers.onResetScene();
      } else if (key === 't' || key === 'T') {
        handlers.onToggleTheme();
      } else if (key === 'h' || key === 'H') {
        handlers.onToggleCleanMode();
      } else if (key === 'd' || key === 'D') {
        handlers.onToggleDemoMode();
      } else if (key === ' ') {
        e.preventDefault();
        handlers.onTogglePlay();
      } else if (key === '[') {
        handlers.onSpeedDown();
      } else if (key === ']') {
        handlers.onSpeedUp();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
