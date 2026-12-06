export function TimeComparison({ scheduled, projected }: { scheduled: string; projected: string }) {
  const changed = Date.parse(scheduled) !== Date.parse(projected);
  return (
    <div className="whitespace-nowrap font-mono tabular-nums">
      <time dateTime={projected} className={`block text-sm font-semibold ${changed ? "text-signal" : "text-slate-100"}`}>
        {projected.slice(11, 16)}
      </time>
      <span className="block text-[0.625rem] text-muted">{projected.slice(0, 10)}</span>
      {changed && (
        <div className="mt-1 border-l border-line pl-2 text-[0.625rem] text-muted">
          Scheduled <time dateTime={scheduled}>
            {scheduled.slice(0, 10) === projected.slice(0, 10) ? scheduled.slice(11, 16) : scheduled.slice(0, 16).replace("T", " ")}
          </time>
        </div>
      )}
    </div>
  );
}
