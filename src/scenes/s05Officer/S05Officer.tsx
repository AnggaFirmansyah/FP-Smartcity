import type { Theme } from '../../app/theme';
import { S03Dashboard } from '../s03Dashboard/S03Dashboard';
import { SplitView } from '../SplitView';

interface S05OfficerProps {
  theme: Theme;
  cleanMode: boolean;
  demoMode: boolean;
}

export function S05Officer({ theme, cleanMode, demoMode }: S05OfficerProps) {
  return (
    <SplitView
      defaultPhone="officer"
      theme={theme}
      cleanMode={cleanMode}
      demoMode={demoMode}
      dashboard={<S03Dashboard theme={theme} cleanMode={cleanMode} demoMode={demoMode} compact />}
    />
  );
}
