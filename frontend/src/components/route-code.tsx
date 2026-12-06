export function RouteCode({ origin, destination }: { origin: string; destination: string }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap font-mono text-xs font-medium text-slate-200">
      {origin} <span className="text-signal">→</span> {destination}
    </span>
  );
}
