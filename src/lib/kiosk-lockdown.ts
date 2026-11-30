const BLOCKED_EVENTS = ['contextmenu', 'dragstart', 'selectstart'] as const;

/**
 * Stops a customer from opening menus, dragging things around, selecting text or
 * zooming with ctrl+wheel. Returns a function that removes everything again.
 */
export function installKioskLockdown(doc: Document): () => void {
  const block = (event: Event): void => {
    event.preventDefault();
  };
  const blockCtrlWheel = (event: WheelEvent): void => {
    if (event.ctrlKey) {
      event.preventDefault();
    }
  };

  for (const name of BLOCKED_EVENTS) {
    doc.addEventListener(name, block);
  }
  doc.addEventListener('wheel', blockCtrlWheel, { passive: false });

  return () => {
    for (const name of BLOCKED_EVENTS) {
      doc.removeEventListener(name, block);
    }
    doc.removeEventListener('wheel', blockCtrlWheel);
  };
}
