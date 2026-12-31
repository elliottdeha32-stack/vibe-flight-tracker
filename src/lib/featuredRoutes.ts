import { getAirport } from "./airports";
import { distanceNm, estimateBlockMinutes } from "./geo";
import { ALL_TYPES, formatDuration, toQuery } from "./query";
import { cityLabel } from "./routeBrowser";

export interface FeaturedRoute {
  airport: string;
  destination: string;
  from: string;
  to: string;
  photo: number;
  distance: number;
  duration: string;
  href: string;
  stations: readonly string[];
}

// In reading order in the destination photo grid. Each origin lists optional
// METAR stations near its great-circle route, in addition to the two airports.
const destinations = [
  ["LOWI", [["EGLL", "EBBR", "EDDS"], ["EHAM", "EDDL", "EDDS"], ["LOWW", "LOWL", "LOWS"], ["EDDF", "EDDS"]]],
  ["KSFO", [["KLAX", "KSBP", "KMRY"], ["KSEA", "KPDX", "KMFR"], ["KLAS", "KFAT"], ["KDEN", "KSLC", "KRNO"]]],
  ["RJTT", [["RKSI", "RKTN", "RJNK"], ["RCTP", "RJFK", "RJOK"], ["ZSPD", "RJFF", "RJBB"], ["RJCC", "RJSM"]]],
  ["EGLL", [["KJFK", "CYQX", "EINN"], ["CYUL", "EINN"], ["LPPT", "LEST", "LFRS"], ["EGPF", "EGCC"]]],
  ["YSSY", [["YMML", "YSCB"], ["YBBN", "YCFS", "YWLM"], ["YPAD", "YMIA", "YSWG"], ["NZAA"]]],
  ["OMDB", [["VABB", "OOMS"], ["OTHH", "OMAA"], ["OERK", "OEDF"], ["OOMS"]]],
  ["WSSS", [["OMDB", "VABB", "VOHS", "WITT"], ["VTBS", "VDDS"], ["WIII", "WIPP"], ["VVTS"]]],
  ["LPPT", [["LEMD", "LEBZ"], ["LFPG", "LFRS", "LEAS"], ["EGLL", "LFRS", "LEST"], ["GCTS"]]],
  ["KJFK", [["LFPG", "EINN", "CYQX"], ["KBOS", "KPVD"], ["KORD", "KCLE", "KAVP"], ["KMIA", "KMYR", "KORF"]]],
] as const;

export const featuredRoutes: FeaturedRoute[] = destinations.flatMap(([destination, origins], photo) =>
  origins.map(([airport, ...stations]) => {
    const dep = getAirport(airport)!;
    const arr = getAirport(destination)!;
    const distance = Math.round(distanceNm(dep.lat, dep.lon, arr.lat, arr.lon));
    return {
      airport, destination, photo, distance,
      from: cityLabel(dep), to: cityLabel(arr),
      duration: formatDuration(Math.round(estimateBlockMinutes(distance) / 5) * 5),
      href: "/results?" + toQuery({
        types: ALL_TYPES, airlines: [], minMinutes: 30, maxMinutes: 1440, airport, destination, hours: 12,
      }),
      stations: [airport, destination, ...stations],
    };
  }),
);
