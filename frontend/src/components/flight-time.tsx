export function FlightTime({ value }: { value: string }) {
  return <time dateTime={value} className="whitespace-nowrap tabular-nums">{value.slice(0, 16).replace("T", " ")}</time>;
}
