export interface Flight {
  number: string;
  origin: string;
  destination: string;
  departureUtc: string;
  status: "On time" | "Delayed";
}

interface Aircraft {
  registration: string;
  status: "Active" | "Maintenance";
}

export interface Disruption {
  id: string;
  title: string;
  airport: string;
  detail: string;
  status: "Active" | "Resolved";
}

const flights: Flight[] = [
  { number: "SK 418", origin: "ORD", destination: "LGA", departureUtc: "18:40", status: "Delayed" },
  { number: "SK 207", origin: "DFW", destination: "DEN", departureUtc: "18:25", status: "On time" },
  { number: "SK 631", origin: "ATL", destination: "BOS", departureUtc: "18:10", status: "On time" },
  { number: "SK 152", origin: "ORD", destination: "DCA", departureUtc: "17:55", status: "Delayed" },
  { number: "SK 384", origin: "SEA", destination: "SFO", departureUtc: "17:35", status: "On time" },
  { number: "SK 509", origin: "LAX", destination: "PHX", departureUtc: "17:20", status: "Delayed" },
  { number: "SK 226", origin: "DEN", destination: "MSP", departureUtc: "17:05", status: "On time" },
  { number: "SK 742", origin: "BOS", destination: "ATL", departureUtc: "16:50", status: "On time" },
];

const aircraft: Aircraft[] = [
  { registration: "N201SO", status: "Active" },
  { registration: "N202SO", status: "Active" },
  { registration: "N203SO", status: "Active" },
  { registration: "N204SO", status: "Active" },
  { registration: "N205SO", status: "Active" },
  { registration: "N206SO", status: "Active" },
  { registration: "N207SO", status: "Maintenance" },
];

const disruptions: Disruption[] = [
  { id: "weather-ord", title: "Weather flow restrictions", airport: "ORD", detail: "Thunderstorms are reducing departure capacity. SK 418 and SK 152 are delayed.", status: "Active" },
  { id: "maintenance-lax", title: "Aircraft maintenance", airport: "LAX", detail: "SK 509 is awaiting a replacement aircraft.", status: "Active" },
];

export const dashboard = {
  totalFlights: flights.length,
  onTimeFlights: flights.filter(({ status }) => status === "On time").length,
  delayedFlights: flights.filter(({ status }) => status === "Delayed").length,
  activeAircraft: aircraft.filter(({ status }) => status === "Active").length,
  recentFlights: flights.toSorted((a, b) => b.departureUtc.localeCompare(a.departureUtc)).slice(0, 6),
  activeDisruptions: disruptions.filter(({ status }) => status === "Active"),
};
