const COLUMNS = 3;
const ROWS = 4;

// These timings match the scan-beam animation in index.css (2.4 s sweep, 120 px beam, 130 px per row of doors).
// A door's glow starts when the beam reaches it: first row at 440 ms, then every 500 ms, a little later per column.
const FIRST_ROW_DELAY_MS = 440;
const ROW_STEP_MS = 500;
const COLUMN_STEP_MS = 80;

const VENT_SLITS = [0, 1, 2] as const;

/** A wall of locker doors with a light beam sweeping down it; each door lights up as the beam passes. Decoration only. */
export function LockerWall() {
  return (
    <div aria-hidden="true" className="relative overflow-hidden rounded-2xl">
      <div className="grid grid-cols-3 gap-5">
        {Array.from({ length: COLUMNS * ROWS }, (_, index) => {
          const column = index % COLUMNS;
          const row = Math.floor(index / COLUMNS);
          const glowDelay = `${FIRST_ROW_DELAY_MS + row * ROW_STEP_MS + column * COLUMN_STEP_MS}ms`;
          return (
            <div key={index} className="relative h-[110px] w-[150px] rounded-xl border-2 border-line bg-surface">
              <div
                className="absolute -inset-0.5 animate-door-glow rounded-xl border-2 border-brand bg-brand-soft"
                style={{ animationDelay: glowDelay }}
              />
              <div className="absolute inset-x-5 top-3 flex flex-col gap-1">
                {VENT_SLITS.map((slit) => (
                  <div key={slit} className="h-[3px] rounded-full bg-slate-200" />
                ))}
              </div>
              <div className="absolute top-1/2 right-4 h-9 w-1.5 -translate-y-1/2 rounded-full bg-slate-300" />
              <div className="absolute bottom-3 left-4 h-2.5 w-2.5 rounded-full bg-slate-300" />
              <div
                className="absolute bottom-3 left-4 h-2.5 w-2.5 animate-door-glow rounded-full bg-brand"
                style={{ animationDelay: glowDelay }}
              />
            </div>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[120px] animate-scan-beam bg-gradient-to-b from-transparent via-brand/35 to-transparent" />
    </div>
  );
}
