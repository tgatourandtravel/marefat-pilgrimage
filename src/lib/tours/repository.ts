/**
 * Tour data access (SERVER ONLY — do not import from client components).
 *
 * Source of truth: Sanity (`tour` documents, published perspective).
 * Fallback: `TOURS` in src/data/tours.ts, used only when Sanity is not
 * configured, unreachable, or the dataset has no tours yet (not seeded).
 *
 * Whatever the source, listing/booking decisions go through ./expiry so an
 * expired or archived tour is never listed or bookable.
 */
import { client, freshClient } from "@/lib/sanity/client";
import { TOURS, withComputedDuration, type Tour } from "@/data/tours";
import { isTourBookable, isTourListed } from "./expiry";

const REVALIDATE_SECONDS = 300;
export const TOURS_CACHE_TAG = "tours";

// Everything on the document, with the fields the app expects normalised.
const TOURS_QUERY = /* groq */ `*[_type == "tour" && defined(slug.current)]{
  ...,
  "slug": slug.current,
  "imagePaths": coalesce(imagePaths, []),
  "uploadedImages": coalesce(images[].asset->url, []),
  "cardImage": cardImagePath
}`;

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** GROQ returns `null` for missing fields; the app types use `undefined`. */
function stripNulls(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== null).map(stripNulls);
  }
  if (isJsonObject(value)) {
    const out: JsonObject = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry !== null) {
        out[key] = stripNulls(entry);
      }
    }
    return out;
  }
  return value;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Convert a raw Sanity document into the app's `Tour`, or null if it is unusable. */
export function normalizeSanityTour(raw: unknown): Tour | null {
  const cleaned = stripNulls(raw);
  if (!isJsonObject(cleaned)) return null;

  const { slug, title, startDate, endDate } = cleaned;
  if (!isNonEmptyString(slug) || !isNonEmptyString(title) || !isNonEmptyString(startDate) || !isNonEmptyString(endDate)) {
    console.error("[tours] Skipping invalid tour document", { slug, title });
    return null;
  }

  const { imagePaths, uploadedImages, ...rest } = cleaned;
  const images = [...toStringArray(imagePaths), ...toStringArray(uploadedImages)];

  // Required scalar/array fields are enforced by the Sanity schema; the cast
  // below is guarded by the checks above.
  const tour = {
    ...rest,
    slug,
    title,
    startDate,
    endDate,
    images: images.length > 0 ? images : undefined,
    highlights: toStringArray(cleaned.highlights),
    itinerary: toStringArray(cleaned.itinerary),
    included: toStringArray(cleaned.included),
    excluded: toStringArray(cleaned.excluded),
    documentsNeeded: toStringArray(cleaned.documentsNeeded),
    packages: Array.isArray(cleaned.packages) ? cleaned.packages : [],
  } as unknown as Tour;

  return withComputedDuration(tour);
}

function staticTours(): Tour[] {
  return TOURS.map(withComputedDuration);
}

interface LoadOptions {
  /** Bypass all caches (booking APIs). */
  fresh?: boolean;
}

async function loadTours({ fresh = false }: LoadOptions = {}): Promise<Tour[]> {
  const source = fresh ? freshClient : client;
  if (!source) {
    return staticTours();
  }

  try {
    const docs = await source.fetch<unknown[]>(
      TOURS_QUERY,
      {},
      fresh ? { cache: "no-store" } : { next: { revalidate: REVALIDATE_SECONDS, tags: [TOURS_CACHE_TAG] } }
    );

    if (!Array.isArray(docs) || docs.length === 0) {
      // Dataset not seeded yet — keep the site working from the static file.
      return staticTours();
    }

    return docs.map(normalizeSanityTour).filter((tour): tour is Tour => tour !== null);
  } catch (error) {
    console.error("[tours] Sanity fetch failed, falling back to static data:", error);
    return staticTours();
  }
}

function byPopularityThenDate(a: Tour, b: Tour): number {
  const popularity = (b.popularityScore ?? 0) - (a.popularityScore ?? 0);
  return popularity !== 0 ? popularity : a.startDate.localeCompare(b.startDate);
}

/** Every tour, any status (admin/reference use). */
export async function getAllToursAnyStatus(options?: LoadOptions): Promise<Tour[]> {
  return loadTours(options);
}

/** Tours shown on /tours and in the sitemap: active only. */
export async function getListedTours(now: Date = new Date()): Promise<Tour[]> {
  const tours = await loadTours();
  return tours.filter((tour) => isTourListed(tour, now)).sort(byPopularityThenDate);
}

/** Featured tours for the home page: active only. */
export async function getFeaturedListedTours(now: Date = new Date()): Promise<Tour[]> {
  const tours = await getListedTours(now);
  return tours.filter((tour) => tour.isFeatured === true);
}

/** A tour by slug regardless of status, so old links render an "ended" state, not a 404. */
export async function getTourBySlugAnyStatus(slug: string, options?: LoadOptions): Promise<Tour | undefined> {
  const tours = await loadTours(options);
  return tours.find((tour) => tour.slug === slug);
}

export interface BookingTourLookup {
  tour: Tour | undefined;
  bookable: boolean;
}

/** Authoritative, uncached check used by the booking and payment APIs. */
export async function getTourForBooking(slug: string, now: Date = new Date()): Promise<BookingTourLookup> {
  const tour = await getTourBySlugAnyStatus(slug, { fresh: true });
  return { tour, bookable: tour ? isTourBookable(tour, now) : false };
}
