export function StatusBadge({ label, color }: { label: string; color: string }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded border border-current/20 px-2 py-1 font-mono text-[0.625rem] leading-none font-semibold tracking-wide uppercase ${color}`}>
      <span aria-hidden="true" className="size-1 rotate-45 bg-current" />
      {label}
    </span>
  );
}
