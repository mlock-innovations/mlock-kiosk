/** Shown for a few seconds while the kiosk recovers from a crashed screen. */
export function CrashNotice() {
  return (
    <div
      role="alert"
      className="flex h-full flex-col items-center justify-center gap-6 px-16 text-center text-slate-900"
    >
      <p className="text-4xl font-bold">Something went wrong</p>
      <p className="text-4xl font-bold">कुछ गलत हो गया</p>
      <p className="text-2xl text-slate-600">Returning to the start screen…</p>
      <p className="text-2xl text-slate-600">शुरुआती स्क्रीन पर लौट रहे हैं…</p>
    </div>
  );
}
