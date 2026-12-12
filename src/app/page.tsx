import { SearchWizard } from "@/components/SearchWizard";

export default function Home() {
  return (
    <div className="container">
      <section className="hero">
        <h1>Simple Flights</h1>
        <p>Pick an aircraft, a flight length and where you&apos;re leaving from. Fly a real flight, planned in SimBrief.</p>
      </section>
      <SearchWizard />
    </div>
  );
}
