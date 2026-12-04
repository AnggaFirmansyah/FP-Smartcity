import type { Theme } from '../../app/theme';
import { S03Dashboard } from '../s03Dashboard/S03Dashboard';
import { SplitView } from '../SplitView';

interface S06ResidentProps {
  theme: Theme;
  cleanMode: boolean;
  demoMode: boolean;
}

export function S06Resident({ theme, cleanMode, demoMode }: S06ResidentProps) {
  return (
    <SplitView
      defaultPhone="warga"
      theme={theme}
      cleanMode={cleanMode}
      demoMode={demoMode}
      dashboard={
        <S03Dashboard
          theme={theme}
          cleanMode={cleanMode}
          demoMode={demoMode}
          compact
          defaultLayers={{ laporan: true }}
        />
      }
    />
  );
}
