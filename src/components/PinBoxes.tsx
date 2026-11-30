import { PIN_LENGTH } from '../lib/pin';

type CellState = 'empty' | 'active' | 'filled' | 'error';

const BORDER: Record<CellState, string> = {
  empty: 'border-slate-300',
  filled: 'border-slate-300',
  active: 'border-forest',
  error: 'border-danger',
};

function cellState(index: number, enteredCount: number, isWrong: boolean): CellState {
  if (index < enteredCount) return isWrong ? 'error' : 'filled';
  if (index === enteredCount && enteredCount < PIN_LENGTH) return 'active';
  return 'empty';
}

interface PinBoxesProps {
  /** How many digits have been entered. The digits themselves are never passed in. */
  enteredCount: number;
  isWrong: boolean;
}

export function PinBoxes({ enteredCount, isWrong }: PinBoxesProps) {
  return (
    <div data-testid="pin-boxes" className="flex w-full items-center justify-center gap-[25px]">
      {Array.from({ length: PIN_LENGTH }, (_, index) => {
        const state = cellState(index, enteredCount, isWrong);
        return (
          <div
            key={index}
            data-state={state}
            className={`flex h-20 w-20 items-center justify-center rounded-2xl border-[1.5px] bg-white ${BORDER[state]}`}
          >
            {state === 'active' ? <div className="h-[30px] w-0.5 animate-pulse bg-forest" /> : null}
            {state === 'filled' ? <div className="h-[30px] w-[30px] rounded-full bg-pine" /> : null}
            {state === 'error' ? <div className="h-[30px] w-[30px] rounded-full bg-danger" /> : null}
          </div>
        );
      })}
    </div>
  );
}
