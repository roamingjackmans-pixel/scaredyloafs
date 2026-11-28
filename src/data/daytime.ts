// Times of day the player can pick at the start of a run (sunny levels only): each throws shadows a different way, so
// Spooky stacks can be aimed across the path. In the valley the sun goes all the way round. `sun` is the direction
// shadows FALL, in degrees (0 = right, 90 = down, 180 = left, 270 = up), like Light.sun. Every time keeps the level's
// own shadow length, so the choice is about direction only.

export interface DayTime {
  id: string;
  name: string;
  sun: number;
  arrow: string;
}

export const DAY_TIMES: DayTime[] = [
  { id: 'dawn', name: 'Dawn', sun: 180, arrow: '←' },
  { id: 'morning', name: 'Morning', sun: 225, arrow: '↖' },
  { id: 'noon', name: 'Noon', sun: 270, arrow: '↑' },
  { id: 'afternoon', name: 'Afternoon', sun: 315, arrow: '↗' },
  { id: 'sunset', name: 'Sunset', sun: 0, arrow: '→' },
  { id: 'evening', name: 'Late evening', sun: 45, arrow: '↘' },
  { id: 'midnight', name: 'Midnight sun', sun: 90, arrow: '↓' },
  { id: 'early', name: 'Before dawn', sun: 135, arrow: '↙' },
];

export const DAY_TIME_BY_ID: Record<string, DayTime> = Object.fromEntries(DAY_TIMES.map((d) => [d.id, d]));

/** the arrow closest to a shadow direction (for showing a level's usual light) */
export function arrowFor(sun: number): string {
  const a = ((sun % 360) + 360) % 360;
  let best = DAY_TIMES[0]!;
  let bd = 999;
  for (const d of DAY_TIMES) {
    const diff = Math.min(Math.abs(d.sun - a), 360 - Math.abs(d.sun - a));
    if (diff < bd) {
      bd = diff;
      best = d;
    }
  }
  return best.arrow;
}
