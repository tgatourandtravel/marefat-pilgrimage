import Link from "next/link";
import { Card } from "@/components/ui";
import type { Tour } from "@/data/tours";

interface TourEndedProps {
  tour: Pick<Tour, "title" | "destination" | "startDate" | "endDate">;
}

const formatDate = (isoDate: string): string =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** Friendly state for archived / expired tour URLs (old links must not 404). */
export function TourEnded({ tour }: TourEndedProps) {
  return (
    <main className="bg-ivory">
      <section className="mx-auto max-w-2xl px-6 py-20 sm:px-8 lg:py-28">
        <Card variant="elevated" padding="xl" className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
            Tour ended
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-charcoal sm:text-4xl">{tour.title}</h1>
          <p className="mt-2 text-sm text-charcoal/60">
            {tour.destination} · {formatDate(tour.startDate)} – {formatDate(tour.endDate)}
          </p>

          <div className="mx-auto my-6 h-px w-16 bg-gold/60" />

          <p className="text-base text-charcoal/80">
            This tour has ended and is no longer open for booking. Explore our current journeys, or
            contact our team and we will gladly help you plan the next departure.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/tours"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-charcoal px-6 text-sm font-medium text-ivory shadow-soft transition hover:bg-charcoal/90"
            >
              Browse current tours
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-charcoal/15 bg-ivory/80 px-6 text-sm font-medium text-charcoal shadow-sm shadow-charcoal/5 transition hover:border-gold"
            >
              Contact us
            </Link>
          </div>
        </Card>
      </section>
    </main>
  );
}
