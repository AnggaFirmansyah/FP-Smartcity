import { BatteryFull, Signal, Wifi } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatSimTime } from '../sim/clock';
import { useSimStore } from '../sim/store';

const PHONE_WIDTH = 390;
const PHONE_HEIGHT = 844;
const MAX_SCALE = 1.04;

interface PhoneFrameProps {
  children: ReactNode;
  /** Rendered in a top overlay so it can slide down over the screen content. */
  banner?: ReactNode;
  bannerActive?: boolean;
  'data-testid'?: string;
}

/**
 * A fixed 390x844 logical phone that scales to the height (and width) of its
 * column. The transform never changes the document's layout, so the page can
 * stay viewport-locked at 1366x768.
 */
export function PhoneFrame({
  children,
  banner,
  bannerActive = !!banner,
  'data-testid': dataTestId = 'phone-frame',
}: PhoneFrameProps) {
  const simMinutes = useSimStore((state) => state.clock.simMinutes);
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [header, setHeader] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const measure = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      const next = Math.min(rect.width / PHONE_WIDTH, rect.height / PHONE_HEIGHT, MAX_SCALE);
      setScale((previous) => (Math.abs(previous - next) < 0.002 ? previous : next));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const target = hostRef.current?.querySelector<HTMLElement>('[data-testid="officer-app-header"]') ?? null;
    target?.classList.toggle('has-notification', bannerActive);
    setHeader(target);
    return () => target?.classList.remove('has-notification');
  }, [banner, bannerActive]);

  const scaledWidth = PHONE_WIDTH * scale;
  const scaledHeight = PHONE_HEIGHT * scale;

  return (
    <div
      ref={hostRef}
      className="flex h-full min-h-0 w-full flex-1 items-start justify-center self-stretch"
      data-testid={dataTestId}
    >
      <div
        className="shrink-0"
        style={{ width: scaledWidth, height: scaledHeight }}
        aria-hidden={scale === 0}
      >
        <div
          className="phone-frame relative flex h-[844px] w-[390px] flex-col rounded-[46px] border border-[var(--phone-bezel-border)] bg-[var(--phone-bezel)] p-[9px]"
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            visibility: scale === 0 ? 'hidden' : 'visible',
          }}
        >
          <div className="phone-screen relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[38px] bg-[var(--p-bg)] text-[var(--p-text)]">
            <div className="relative z-20 flex h-[40px] shrink-0 items-end justify-between px-5 pb-1">
              <span className="tabular-nums text-[12px] font-bold leading-none">
                {formatSimTime(simMinutes).replace(' WIB', '')}
              </span>
              <span className="flex items-center gap-1.5" aria-label="Sinyal, Wi-Fi, baterai">
                <Signal className="h-3.5 w-3.5" aria-hidden="true" />
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                <BatteryFull className="h-4 w-4" aria-hidden="true" />
              </span>
              <span
                className="absolute left-1/2 top-1.5 h-[21px] w-[92px] -translate-x-1/2 rounded-full bg-[var(--phone-bezel)]"
                aria-hidden="true"
              >
                <span className="absolute right-2 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-[var(--phone-camera)]" />
              </span>
            </div>

            <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>

            {banner && header ? createPortal(banner, header) : null}

            <div
              className="pointer-events-none absolute bottom-1.5 left-1/2 z-20 h-1 w-[118px] -translate-x-1/2 rounded-full bg-[var(--p-text)]/30"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
