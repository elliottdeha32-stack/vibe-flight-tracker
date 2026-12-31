import { connection } from "next/server";
import { FeaturedRoutes, RecentSearches } from "@/components/FeaturedRoutes";
import { SearchWizard } from "@/components/SearchWizard";
import { featuredRoutes } from "@/lib/featuredRoutes";

async function featuredVisit() {
  await connection();
  return { seed: Math.floor(Math.random() * 2 ** 32), now: Date.now() };
}

export default async function Home() {
  const visit = await featuredVisit();

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>Find your next flight</h1>
          <p>Discover real-world routes and plan your flight with SimBrief.</p>
        </div>
      </section>
      <div className="container home">
        <SearchWizard />
        <RecentSearches />
        <FeaturedRoutes routes={featuredRoutes} {...visit} />
      </div>
    </>
  );
}
