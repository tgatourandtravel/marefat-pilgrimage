import Link from "next/link";
import type { Metadata } from "next";
import { getListedTours, getTourBySlugAnyStatus } from "@/lib/tours/repository";
import { isTourBookable } from "@/lib/tours/expiry";
import { TourEnded } from "@/components/tours/TourEnded";
import TourDetailClient from "./TourDetailClient";

// Re-evaluate at most every 5 minutes. Slugs not pre-rendered (archived tours,
// new tours) are rendered on demand, so old links show an "ended" page, not a 404.
export const revalidate = 300;
export const dynamicParams = true;

// Pre-render active tours only
export async function generateStaticParams() {
  const tours = await getListedTours();
  return tours.map((tour) => ({ slug: tour.slug }));
}

type Props = {
  params: { slug: string };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tour = await getTourBySlugAnyStatus(params.slug);
  if (!tour) {
    return {
      title: "Tour not found – Marefat Pilgrimage",
    };
  }
  if (!isTourBookable(tour)) {
    return {
      title: `${tour.title} (ended) – Marefat Pilgrimage`,
      robots: { index: false, follow: true },
    };
  }
  return {
    title: `${tour.title} – Marefat Pilgrimage`,
    description: tour.description,
  };
}

export default async function TourDetailPage({ params }: Props) {
  const tour = await getTourBySlugAnyStatus(params.slug);

  if (!tour) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-16 sm:px-8 lg:px-12">
        <p className="text-sm text-charcoal/70">
          The requested tour could not be found. You can{" "}
          <Link
            href="/tours"
            className="font-medium text-charcoal underline-offset-4 hover:underline"
          >
            browse all tours
          </Link>{" "}
          or{" "}
          <Link
            href="/contact"
            className="font-medium text-charcoal underline-offset-4 hover:underline"
          >
            contact our team
          </Link>
          .
        </p>
      </main>
    );
  }

  // Expired or archived: keep the URL alive with a friendly state (never a 404).
  if (!isTourBookable(tour)) {
    return <TourEnded tour={tour} />;
  }

  return (
    <main className="bg-ivory">
      <TourDetailClient tour={tour} />
    </main>
  );
}
