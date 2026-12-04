import type { Theme } from '../../app/theme';
import { S03Dashboard } from '../s03Dashboard/S03Dashboard';
import { SplitView } from '../SplitView';
import { SimControls } from './SimControls';

interface S04IncidentProps {
  theme: Theme;
  cleanMode: boolean;
  demoMode: boolean;
}

export function S04Incident({ theme, cleanMode, demoMode }: S04IncidentProps) {
  return (
    <SplitView
      defaultPhone="officer"
      theme={theme}
      cleanMode={cleanMode}
      demoMode={demoMode}
      dashboard={
        <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="s04-dashboard">
          <S03Dashboard
            theme={theme}
            cleanMode={cleanMode}
            demoMode={demoMode}
            compact
            defaultLayers={{ laporan: true }}
          />
          <SimControls />
        </div>
      }
    />
  );
}
