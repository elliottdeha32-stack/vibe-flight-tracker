import { Suspense } from "react";
import { ResultsView } from "@/components/ResultsView";

export const metadata = { title: "Flights · Simple Flights" };

export default function ResultsPage() {
  return (
    <Suspense fallback={<p className="status">Loading…</p>}>
      <ResultsView />
    </Suspense>
  );
}
