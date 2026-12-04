export interface SimClock {
  /** Minutes since 00:00 WIB (e.g. 480 = 08:00 WIB). */
  simMinutes: number;
  speed: number;
  running: boolean;
}

export const INITIAL_CLOCK: SimClock = {
  simMinutes: 8 * 60,
  speed: 1,
  running: false,
};

export function formatSimTime(simMinutes: number): string {
  const total = ((Math.floor(simMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm} WIB`;
}

export function advanceClock(clock: SimClock, deltaMinutes: number): SimClock {
  return {
    ...clock,
    simMinutes: clock.simMinutes + deltaMinutes * clock.speed,
  };
}
