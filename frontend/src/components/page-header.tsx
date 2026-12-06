import { connection } from "next/server";

const operationsDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

const dateAttribute = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Chicago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export async function PageHeader({ title, overview = false }: { title: string; overview?: boolean }) {
  await connection();
  const today = new Date();

  return (
    <header className={`ops-heading mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-5 sm:px-7 ${overview ? "min-h-28 py-5 sm:min-h-32" : "min-h-26 py-5"}`}>
      <div>
        {overview && <p className="console-label mb-2 text-signal">Flight operations</p>}
        <h1 className={`font-semibold tracking-tight ${overview ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"}`}>{title}</h1>
      </div>
      <div className="rounded border border-line bg-console/80 px-3 py-1.5">
        <time dateTime={dateAttribute.format(today)} className="font-mono text-xs font-medium text-slate-200">
          {operationsDate.format(today)}
        </time>
        <span className="ml-2 font-mono text-[0.625rem] text-muted">CT</span>
      </div>
    </header>
  );
}
