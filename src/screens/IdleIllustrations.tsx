const DOOR_W = 140;
const DOOR_H = 120;
const COLS = [20, 190, 360] as const;
const ROWS = [20, 160, 300] as const;
const PIN_X = [150, 194, 238, 282, 326, 370] as const;
const KEY_COLS = [200, 260, 320] as const;
const KEY_ROWS = [160, 220, 280] as const;

interface WallDoor {
  readonly key: string;
  readonly x: number;
  readonly y: number;
}

/** Every locker door except the middle one, which is the door that opens in the animation. */
const WALL_DOORS: readonly WallDoor[] = ROWS.flatMap((y, row) => COLS.map((x, col) => ({ key: `${row}-${col}`, x, y, middle: row === 1 && col === 1 }))).filter(
  (door) => !door.middle,
);

/** Step 1: a door of the locker wall opens, a bag slides in, the door closes. */
export function LockerIllustration() {
  return (
    <svg viewBox="0 0 520 440" aria-hidden="true" className="h-[440px] w-[520px]">
      {WALL_DOORS.map((door) => (
        <g key={door.key}>
          <rect x={door.x} y={door.y} width={DOOR_W} height={DOOR_H} rx={14} strokeWidth={2} className="fill-brand-soft stroke-brand" />
          <circle cx={door.x + DOOR_W - 22} cy={door.y + DOOR_H / 2} r={6} className="fill-brand" />
        </g>
      ))}
      <rect x={190} y={160} width={DOOR_W} height={DOOR_H} rx={14} className="fill-pine" />
      <g className="animate-idle-bag">
        <rect x={235} y={196} width={50} height={46} rx={9} className="fill-brand" />
        <path d="M245 196 v-8 a15 15 0 0 1 30 0 v8" fill="none" strokeWidth={5} strokeLinecap="round" className="stroke-brand" />
      </g>
      <g className="origin-left animate-idle-door [transform-box:fill-box]">
        <rect x={190} y={160} width={DOOR_W} height={DOOR_H} rx={14} strokeWidth={3} className="fill-white stroke-forest" />
        <circle cx={308} cy={220} r={7} className="fill-forest" />
      </g>
    </svg>
  );
}

/** Step 2: a phone whose clock keeps running, with a green "paid" pill. */
export function PhoneIllustration() {
  return (
    <svg viewBox="0 0 520 440" aria-hidden="true" className="h-[440px] w-[520px]">
      <rect x={160} y={10} width={200} height={420} rx={34} strokeWidth={6} className="fill-white stroke-pine" />
      <rect x={230} y={28} width={60} height={8} rx={4} className="fill-line" />
      <circle cx={260} cy={160} r={64} fill="none" strokeWidth={8} className="stroke-brand" />
      <line x1={260} y1={160} x2={260} y2={116} strokeWidth={7} strokeLinecap="round" className="origin-bottom animate-idle-hand stroke-pine [transform-box:fill-box]" />
      <circle cx={260} cy={160} r={6} className="fill-pine" />
      <rect x={190} y={260} width={140} height={14} rx={7} className="fill-surface" />
      <rect x={190} y={290} width={100} height={14} rx={7} className="fill-surface" />
      <g className="animate-idle-pop">
        <rect x={190} y={336} width={140} height={54} rx={27} strokeWidth={2} className="fill-brand-soft stroke-brand" />
        <path d="M222 363 l12 12 l24 -26" fill="none" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" className="stroke-forest" />
        <rect x={272} y={357} width={40} height={12} rx={6} className="fill-forest" />
      </g>
    </svg>
  );
}

/** Step 3: the kiosk keypad, six PIN dots filling one by one, then a green tick. */
export function KeypadIllustration() {
  return (
    <svg viewBox="0 0 520 440" aria-hidden="true" className="h-[440px] w-[520px]">
      <rect x={110} y={20} width={300} height={400} rx={28} className="fill-pine" />
      {PIN_X.map((x, index) => (
        <g key={x}>
          <circle cx={x} cy={84} r={13} fill="none" strokeWidth={3} className="stroke-white" />
          <circle cx={x} cy={84} r={13} className="animate-idle-dot fill-brand" style={{ animationDelay: `${(0.4 + index * 0.4).toFixed(1)}s` }} />
        </g>
      ))}
      {KEY_ROWS.flatMap((y) => KEY_COLS.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={22} fillOpacity={0.14} className="fill-white" />))}
      <g className="origin-center animate-idle-ok [transform-box:fill-box]">
        <circle cx={260} cy={372} r={30} className="fill-brand" />
        <path d="M244 372 l11 11 l21 -23" fill="none" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" className="stroke-white" />
      </g>
    </svg>
  );
}
