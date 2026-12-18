/* All Tours listing with advanced filters */
import { getListedTours } from "@/lib/tours/repository";
import ToursClient from "./ToursClient";

// Re-evaluate at most every 5 minutes; expired tours are also filtered at query time.
export const revalidate = 300;

export default async function ToursPage() {
  // Active tours only (expired and archived tours are excluded in the repository)
  const tours = await getListedTours();
  return <ToursClient tours={tours} />;
}
