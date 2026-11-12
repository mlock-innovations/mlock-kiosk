interface SearchProgressProps {
  readonly total: number;
  /** Zero-based index of the step in progress. Every step up to and including it is filled. */
  readonly current: number;
}

/** A row of small bars that fill as the search moves through its steps. Decoration only: the text says the same. */
export function SearchProgress({ total, current }: SearchProgressProps) {
  return (
    <div aria-hidden="true" data-testid="search-progress" className="flex gap-3">
      {Array.from({ length: total }, (_, index) => (
        <div
          key={index}
          data-filled={index <= current ? 'true' : 'false'}
          className={`h-1.5 w-16 rounded-full transition-colors duration-500 ${index <= current ? 'bg-brand' : 'bg-line'}`}
        />
      ))}
    </div>
  );
}
