import { redirect } from "next/navigation";
import { getTourForBooking } from "@/lib/tours/repository";
import BookClient from "./BookClient";

// Always evaluated per request: booking availability must never be served from a cache.
export const dynamic = "force-dynamic";

type Props = {
  params: { slug: string };
};

export default async function TourBookingPage({ params }: Props) {
  const { tour, bookable } = await getTourForBooking(params.slug);

  // Unknown, expired or archived tours cannot be booked. Send visitors to the
  // tour page (friendly "tour ended" state) or the listing.
  if (!tour) {
    redirect("/tours");
  }
  if (!bookable) {
    redirect(`/tours/${params.slug}`);
  }

  return <BookClient params={params} tour={tour} />;
}
