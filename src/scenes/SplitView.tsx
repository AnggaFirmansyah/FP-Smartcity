import { Smartphone } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { Theme } from '../app/theme';
import { OfficerApp } from '../components/phone/OfficerApp';
import { ResidentApp } from '../components/phone/ResidentApp';

export type PhoneKind = 'officer' | 'warga';

interface SplitViewProps {
  defaultPhone: PhoneKind;
  dashboard: ReactNode;
  theme: Theme;
  cleanMode: boolean;
  demoMode: boolean;
}

/**
 * Shared 68/32 split used by S04–S06. The phone column scales its handset to
 * the available height, so the document itself never scrolls.
 */
export function SplitView({
  defaultPhone,
  dashboard,
  theme,
  cleanMode,
  demoMode,
}: SplitViewProps) {
  const [phone, setPhone] = useState<PhoneKind>(defaultPhone);

  return (
    <section
      data-testid="split-view"
      data-dashboard-theme={theme}
      data-clean={cleanMode ? 'true' : 'false'}
      className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)_minmax(280px,32%)] gap-3"
    >
      <div className="flex min-h-0 min-w-0 flex-col" data-testid="split-dashboard">
        {dashboard}
      </div>

      <aside
        className="flex min-h-0 min-w-0 flex-col gap-2 border-l border-[var(--border)] pl-3"
        data-testid="phone-column"
        aria-label="Ponsel pendamping"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
            <Smartphone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Ponsel</span>
            <span className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--text-muted)]">
              Data ilustrasi
            </span>
          </div>

          <div
            className="flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-0.5"
            role="group"
            aria-label="Pilih aplikasi ponsel"
          >
            <button
              type="button"
              aria-pressed={phone === 'officer'}
              data-testid="phone-switch-officer"
              onClick={() => setPhone('officer')}
              className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${
                phone === 'officer'
                  ? 'bg-[var(--accent)] text-[var(--bg)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Petugas
            </button>
            <button
              type="button"
              aria-pressed={phone === 'warga'}
              data-testid="phone-switch-warga"
              onClick={() => setPhone('warga')}
              className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${
                phone === 'warga'
                  ? 'bg-[var(--accent)] text-[var(--bg)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Warga
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 items-stretch justify-center">
          {phone === 'officer' ? <OfficerApp /> : <ResidentApp demoMode={demoMode} />}
        </div>
      </aside>
    </section>
  );
}
