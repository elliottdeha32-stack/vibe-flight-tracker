import { getAirport } from "./airports";
import { distanceNm, estimateBlockMinutes } from "./geo";
import { ALL_TYPES, formatDuration, toQuery } from "./query";
import { cityLabel } from "./routeBrowser";

export interface FeaturedRoute {
  airport: string;
  destination: string;
  from: string;
  to: string;
  distance: number;
  duration: string;
  href: string;
  stations: readonly string[];
}

// Route suggestions include regional and small airports. Any codes after the
// origin are METAR stations near the route.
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
  ["LEAS", [["LEMD"], ["LEBL", "LEZG"]]],
  ["LEMD", [["LEAS"], ["LEBB"], ["LEVC"]]],
  ["KFAT", [["KLAX"], ["KSEA", "KMFR"], ["KDEN", "KLAS"]]],
  ["KDEN", [["KFAT", "KLAS"], ["KASE"], ["KJAC"]]],
  ["EGAC", [["EGCC"], ["EGBB"], ["EGPH"]]],
  ["EGPE", [["EGLL", "EGNT"], ["EHAM"]]],
  ["EGPC", [["EGPD"]]],
  ["BIIS", [["BIRK"]]],
  ["BIAR", [["BIRK"]]],
  ["BGKK", [["BIKF"]]],
  ["ENSH", [["ENBO"]]],
  ["ENRS", [["ENBO"]]],
  ["ENNM", [["ENVA"]]],
  ["ENSB", [["ENTC"], ["ENGM", "ENTC"]]],
  ["LPMA", [["LPPT"], ["LPPR"]]],
  ["LPHR", [["LPPT"], ["LPPD"]]],
  ["GCLA", [["GCLP"], ["GCXO"]]],
  ["LFBT", [["LFPO", "LFBD"]]],
  ["LOWS", [["EDDF", "EDDM"], ["EGKK", "EBBR"]]],
  ["LDDU", [["LDZA", "LDSP"], ["LFPG", "LSZH"]]],
  ["LQSA", [["LOWW"], ["LTFM", "LBSF"]]],
  ["KJAC", [["KDEN"], ["KORD", "KMSP"]]],
  ["KSUN", [["KSEA"], ["KSLC"]]],
  ["PAKT", [["PAJN"], ["KSEA", "CYZT"]]],
  ["CYXY", [["CYVR", "CYXS"]]],
  ["CYYJ", [["KSEA"]]],
  ["CYXP", [["CYFB"]]],
  ["CYCO", [["CYZF"]]],
  ["NZQN", [["NZAA", "NZWN", "NZCH"], ["YSSY"]]],
  ["NZRO", [["NZAA"], ["NZCH", "NZWN"]]],
  ["YBHM", [["YBBN", "YBRK"], ["YSSY", "YBBN"]]],
  ["YPDN", [["YBCS"], ["YSSY"]]],
  ["RJSK", [["RJTT"]]],
  ["RJCK", [["RJTT", "RJSS"], ["RJCC"]]],
  ["VRMM", [["VCBI"], ["VOBL"]]],
  ["VTSP", [["VTBS"], ["WSSS", "WMKP"]]],
] as const;

export const featuredRoutes: FeaturedRoute[] = destinations.flatMap(([destination, origins]) =>
  origins.map(([airport, ...stations]) => {
    const dep = getAirport(airport)!;
    const arr = getAirport(destination)!;
    const distance = Math.round(distanceNm(dep.lat, dep.lon, arr.lat, arr.lon));
    return {
      airport, destination, distance,
      from: cityLabel(dep), to: cityLabel(arr),
      duration: formatDuration(Math.round(estimateBlockMinutes(distance) / 5) * 5),
      href: "/results?" + toQuery({
        types: ALL_TYPES, airlines: [], minMinutes: 30, maxMinutes: 1440, airport, destination, hours: 12,
      }),
      stations: [airport, destination, ...stations],
    };
  }),
);
