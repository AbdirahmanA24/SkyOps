import type { Aircraft } from "@/lib/aircraft";
import type { Disruption } from "@/lib/disruptions";
import type { Flight } from "@/lib/flights";

export const initialFlights: Flight[] = [
  { id: "sk-418", number: "SK 418", origin: "ORD", destination: "LGA", aircraftId: "AC-201", departureUtc: "2026-11-26T18:40:00.000Z", arrivalUtc: "2026-11-26T20:55:00.000Z", status: "Delayed" },
  { id: "sk-207", number: "SK 207", origin: "DFW", destination: "DEN", aircraftId: "AC-202", departureUtc: "2026-11-26T18:25:00.000Z", arrivalUtc: "2026-11-26T20:20:00.000Z", status: "On time" },
  { id: "sk-631", number: "SK 631", origin: "ATL", destination: "BOS", aircraftId: "AC-203", departureUtc: "2026-11-26T18:10:00.000Z", arrivalUtc: "2026-11-26T20:40:00.000Z", status: "On time" },
  { id: "sk-152", number: "SK 152", origin: "ORD", destination: "DCA", aircraftId: "AC-204", departureUtc: "2026-11-26T17:55:00.000Z", arrivalUtc: "2026-11-26T19:45:00.000Z", status: "Delayed" },
  { id: "sk-384", number: "SK 384", origin: "SEA", destination: "SFO", aircraftId: "AC-205", departureUtc: "2026-11-26T17:35:00.000Z", arrivalUtc: "2026-11-26T19:50:00.000Z", status: "On time" },
  { id: "sk-509", number: "SK 509", origin: "LAX", destination: "PHX", aircraftId: "AC-206", departureUtc: "2026-11-26T17:20:00.000Z", arrivalUtc: "2026-11-26T18:45:00.000Z", status: "Delayed" },
  { id: "sk-226", number: "SK 226", origin: "DEN", destination: "MSP", aircraftId: "AC-202", departureUtc: "2026-11-26T17:05:00.000Z", arrivalUtc: "2026-11-26T19:00:00.000Z", status: "On time" },
  { id: "sk-742", number: "SK 742", origin: "BOS", destination: "ATL", aircraftId: "AC-203", departureUtc: "2026-11-26T16:50:00.000Z", arrivalUtc: "2026-11-26T19:25:00.000Z", status: "On time" },
];

export const initialFleet: Aircraft[] = [
  { id: "AC-201", registration: "N201SO", model: "Boeing 737-800", location: "ORD", status: "Scheduled" },
  { id: "AC-202", registration: "N202SO", model: "Airbus A320neo", location: "DFW", status: "In flight" },
  { id: "AC-203", registration: "N203SO", model: "Airbus A321neo", location: "ATL", status: "Scheduled" },
  { id: "AC-204", registration: "N204SO", model: "Boeing 737-800", location: "ORD", status: "Available" },
  { id: "AC-205", registration: "N205SO", model: "Airbus A320neo", location: "SEA", status: "Available" },
  { id: "AC-206", registration: "N206SO", model: "Boeing 737 MAX 8", location: "LAX", status: "Scheduled" },
  { id: "AC-207", registration: "N207SO", model: "Airbus A320neo", location: "ORD", status: "Maintenance" },
];

export const initialDisruptions: Disruption[] = [
  { id: "DIS-001", flightId: "sk-418", cause: "Weather", delayMinutes: 45, reportedUtc: "2026-11-26T17:50:00.000Z", status: "Active" },
  { id: "DIS-002", flightId: "sk-509", cause: "Mechanical issues", delayMinutes: 30, reportedUtc: "2026-11-26T16:55:00.000Z", status: "Active" },
];
