import { FeaturedRoutes, RecentSearches } from "@/components/FeaturedRoutes";
import { SearchWizard } from "@/components/SearchWizard";
import { getAirport } from "@/lib/airports";
import { distanceNm, estimateBlockMinutes } from "@/lib/geo";
import { ALL_TYPES, formatDuration, toQuery } from "@/lib/query";

// In reading order in the 3×3 destination photo grid.
const featured = [
  ["EGLL", "LOWI", "London", "Innsbruck"],
  ["KLAX", "KSFO", "Los Angeles", "San Francisco"],
  ["RKSI", "RJTT", "Seoul", "Tokyo"],
  ["KJFK", "EGLL", "New York", "London"],
  ["YMML", "YSSY", "Melbourne", "Sydney"],
  ["VABB", "OMDB", "Mumbai", "Dubai"],
  ["OMDB", "WSSS", "Dubai", "Singapore"],
  ["LEMD", "LPPT", "Madrid", "Lisbon"],
  ["LFPG", "KJFK", "Paris", "New York"],
].map(([airport, destination, from, to], photo) => {
  const a = getAirport(airport)!;
  const b = getAirport(destination)!;
  const distance = Math.round(distanceNm(a.lat, a.lon, b.lat, b.lon));
  return {
    airport, destination, from, to, photo, distance,
    duration: formatDuration(Math.round(estimateBlockMinutes(distance) / 5) * 5),
    href: "/results?" + toQuery({
      types: ALL_TYPES, airlines: [], minMinutes: 30, maxMinutes: 1440, airport, destination, hours: 12,
    }),
  };
});

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>Find your next flight</h1>
          <p>Discover real-world routes and plan your flight with SimBrief.</p>
        </div>
      </section>
      <div className="container home">
        <SearchWizard surprise={featured.map((f) => f.href)} />
        <RecentSearches />
        <FeaturedRoutes routes={featured} />
      </div>
    </>
  );
}
