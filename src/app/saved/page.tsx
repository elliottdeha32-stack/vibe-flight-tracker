import { FlightLibraryView } from "@/components/FlightLibraryView";

export const metadata = { title: "Saved flights · Simple Flights" };

export default function SavedFlights() {
  return <FlightLibraryView logbook={false} />;
}
