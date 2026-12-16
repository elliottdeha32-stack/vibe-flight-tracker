import { AIRCRAFT_TYPES } from "./aircraft";

// Fleets are coarse on purpose: this is placeholder data that keeps the app usable without an API key.
const A320CEO = ["A319", "A320", "A321"];
const A320NEO = ["A20N", "A21N"];
const B737NG = ["B737", "B738", "B739"];
export const REGIONAL = ["E170", "E175", "E190", "E195", "E290", "E295", "CRJ2", "CRJ7", "CRJ9", "CRJX", "AT72", "DH8D"];

export interface DemoAirline {
  name: string;
  iata: string;
  icao: string;
  countries: string[];
  fleet: string[];
}

export const AIRLINES: DemoAirline[] = [
  { name: "British Airways", iata: "BA", icao: "BAW", countries: ["GB"], fleet: [...A320CEO, ...A320NEO, "A35K", "A388", "B772", "B77W", "B788", "B789", "B78X", "E190"] },
  { name: "easyJet", iata: "U2", icao: "EZY", countries: ["GB", "FR", "DE", "IT", "ES", "CH", "PT", "NL"], fleet: [...A320CEO, ...A320NEO] },
  { name: "Ryanair", iata: "FR", icao: "RYR", countries: ["GB", "IE", "ES", "IT", "PT", "DE", "FR", "BE", "SE", "DK", "NO"], fleet: ["B738", "B38M"] },
  { name: "Aer Lingus", iata: "EI", icao: "EIN", countries: ["IE", "GB"], fleet: [...A320CEO, "A20N", "A21N", "A333"] },
  { name: "Air France", iata: "AF", icao: "AFR", countries: ["FR"], fleet: ["A318", ...A320CEO, "BCS3", "A332", "A359", "B772", "B77W", "B789"] },
  { name: "Lufthansa", iata: "LH", icao: "DLH", countries: ["DE"], fleet: [...A320CEO, "A20N", "A21N", "A333", "A359", "A388", "B744", "B748", "B789"] },
  { name: "KLM", iata: "KL", icao: "KLM", countries: ["NL"], fleet: [...B737NG, "E175", "E190", "E295", "B772", "B77W", "B789", "B78X", "A332", "A333", "A21N"] },
  { name: "Iberia", iata: "IB", icao: "IBE", countries: ["ES"], fleet: [...A320CEO, "A20N", "A21N", "A332", "A333", "A339", "A359"] },
  { name: "Vueling", iata: "VY", icao: "VLG", countries: ["ES", "IT", "FR", "PT"], fleet: [...A320CEO, "A20N"] },
  { name: "ITA Airways", iata: "AZ", icao: "ITY", countries: ["IT"], fleet: [...A320CEO, "A20N", "A21N", "A332", "A333", "A359"] },
  { name: "SWISS", iata: "LX", icao: "SWR", countries: ["CH"], fleet: [...A320CEO, "A20N", "A21N", "BCS1", "BCS3", "A333", "B77W"] },
  { name: "Austrian", iata: "OS", icao: "AUA", countries: ["AT"], fleet: [...A320CEO, "E195", "B763", "B772", "B788"] },
  { name: "Brussels Airlines", iata: "SN", icao: "BEL", countries: ["BE"], fleet: ["A319", "A320", "A333"] },
  { name: "TAP Air Portugal", iata: "TP", icao: "TAP", countries: ["PT"], fleet: [...A320CEO, "A20N", "A21N", "A332", "A339", "E190", "E195"] },
  { name: "SAS", iata: "SK", icao: "SAS", countries: ["DK", "NO", "SE"], fleet: [...A320CEO, "A20N", "A21N", "A333", "A359", "CRJ7", "CRJ9"] },
  { name: "American Airlines", iata: "AA", icao: "AAL", countries: ["US"], fleet: [...A320CEO, "A21N", "B738", "B38M", "B772", "B77W", "B788", "B789", "E175", "CRJ7", "CRJ9"] },
  { name: "Delta Air Lines", iata: "DL", icao: "DAL", countries: ["US"], fleet: [...A320CEO, "A20N", "A21N", "A332", "A333", "A339", "A359", "BCS1", "BCS3", "B738", "B739", "B752", "B753", "B763", "B764", "E175", "CRJ7", "CRJ9"] },
  { name: "United Airlines", iata: "UA", icao: "UAL", countries: ["US"], fleet: [...A320CEO, "A20N", "B38M", "B39M", "B738", "B739", "B752", "B753", "B763", "B764", "B772", "B77W", "B788", "B789", "B78X", "E175", "CRJ7"] },
  { name: "Southwest Airlines", iata: "WN", icao: "SWA", countries: ["US"], fleet: ["B737", "B738", "B38M"] },
  { name: "JetBlue", iata: "B6", icao: "JBU", countries: ["US"], fleet: ["A320", "A321", "A21N", "E190"] },
  { name: "Alaska Airlines", iata: "AS", icao: "ASA", countries: ["US"], fleet: ["B738", "B739", "B38M", "B39M", "E175"] },
  { name: "Japan Airlines", iata: "JL", icao: "JAL", countries: ["JP"], fleet: ["B738", "B772", "B773", "B77W", "B788", "B789", "A359", "E170", "E190"] },
  { name: "All Nippon Airways", iata: "NH", icao: "ANA", countries: ["JP"], fleet: ["A320", "A20N", "A21N", "B738", "B772", "B773", "B77W", "B788", "B789", "B78X"] },
  { name: "Peach", iata: "MM", icao: "APJ", countries: ["JP"], fleet: ["A320", "A20N"] },
  { name: "Skymark Airlines", iata: "BC", icao: "SKY", countries: ["JP"], fleet: ["B738"] },
  { name: "StarFlyer", iata: "7G", icao: "SFJ", countries: ["JP"], fleet: ["A320", "A20N"] },
  { name: "Air Canada", iata: "AC", icao: "ACA", countries: ["CA"], fleet: ["A319", "A320", "A321", "A333", "BCS3", "B38M", "B77L", "B77W", "B788", "B789", "CRJ9", "DH8D"] },
  { name: "WestJet", iata: "WS", icao: "WJA", countries: ["CA"], fleet: ["B737", "B738", "B38M", "B789", "DH8D"] },
  { name: "Emirates", iata: "EK", icao: "UAE", countries: ["AE"], fleet: ["A388", "A359", "B77W", "B77L"] },
  { name: "Qatar Airways", iata: "QR", icao: "QTR", countries: ["QA"], fleet: ["A320", "A333", "A359", "A35K", "A388", "B77W", "B77L", "B788", "B789"] },
  { name: "Turkish Airlines", iata: "TK", icao: "THY", countries: ["TR"], fleet: ["A319", "A320", "A321", "A21N", "A332", "A333", "A359", "B738", "B739", "B38M", "B39M", "B77W", "B789"] },
  { name: "Virgin Atlantic", iata: "VS", icao: "VIR", countries: ["GB"], fleet: ["A333", "A339", "A35K", "B789"] },
  { name: "Qantas", iata: "QF", icao: "QFA", countries: ["AU"], fleet: ["A21N", "A332", "A333", "A388", "B738", "B789", "BCS3", "DH8D"] },
  { name: "Air New Zealand", iata: "NZ", icao: "ANZ", countries: ["NZ"], fleet: ["A320", "A20N", "A21N", "B77W", "B789", "AT72"] },
  { name: "Singapore Airlines", iata: "SQ", icao: "SIA", countries: ["SG"], fleet: ["A359", "A388", "B738", "B38M", "B77W", "B78X"] },
  { name: "Cathay Pacific", iata: "CX", icao: "CPA", countries: ["HK"], fleet: ["A21N", "A333", "A359", "A35K", "B773", "B77W"] },
  { name: "Demo Air", iata: "DX", icao: "DMO", countries: [], fleet: AIRCRAFT_TYPES.map((t) => t.code) },
];
