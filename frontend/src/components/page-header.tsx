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

export async function PageHeader({ title }: { title: string }) {
  await connection();
  const today = new Date();

  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-800 py-5 md:min-h-21">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <time dateTime={dateAttribute.format(today)} className="text-sm text-slate-400">
        {operationsDate.format(today)}
      </time>
    </header>
  );
}
