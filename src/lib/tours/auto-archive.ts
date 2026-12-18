/**
 * Auto-archive job (SERVER ONLY, used by the daily cron).
 *
 * - Archives published tours whose start date has passed (reason "auto_expired").
 * - Restores tours that were auto-archived but whose date has since been moved
 *   into the future (extended / rescheduled).
 * - Never touches manually archived tours or drafts (published perspective only).
 * - Idempotent: a second run on the same day finds nothing to change.
 *
 * The query-level guard in ./expiry hides expired tours immediately; this job
 * only persists `isArchived`, `archivedAt` and `archiveReason` so the CMS shows them.
 */
import type { SanityClient } from "next-sanity";
import { writeClient } from "@/lib/sanity/client";
import { getBusinessToday } from "./expiry";

export interface AutoArchiveResult {
  today: string;
  archived: string[];
  restored: string[];
}

interface TourRef {
  _id: string;
  slug: string | null;
}

const TO_ARCHIVE_QUERY = /* groq */ `*[
  _type == "tour" && coalesce(isArchived, false) == false && defined(startDate) && startDate < $today
]{ _id, "slug": slug.current }`;

const TO_RESTORE_QUERY = /* groq */ `*[
  _type == "tour" && isArchived == true && archiveReason == "auto_expired" && defined(startDate) && startDate >= $today
]{ _id, "slug": slug.current }`;

const label = (ref: TourRef): string => ref.slug ?? ref._id;

/** `sanity` is injectable for tests/scripts; defaults to the token-authenticated client. */
export async function runAutoArchive(
  now: Date = new Date(),
  sanity: SanityClient | null = writeClient,
): Promise<AutoArchiveResult> {
  if (!sanity) {
    throw new Error("Sanity write client is not configured (NEXT_PUBLIC_SANITY_PROJECT_ID / SANITY_API_TOKEN).");
  }

  const today = getBusinessToday(now);
  const [toArchive, toRestore] = await Promise.all([
    sanity.fetch<TourRef[]>(TO_ARCHIVE_QUERY, { today }),
    sanity.fetch<TourRef[]>(TO_RESTORE_QUERY, { today }),
  ]);

  if (toArchive.length === 0 && toRestore.length === 0) {
    return { today, archived: [], restored: [] };
  }

  const archivedAt = now.toISOString();
  const transaction = sanity.transaction();

  for (const tour of toArchive) {
    transaction.patch(tour._id, (patch) =>
      patch.set({ isArchived: true, archiveReason: "auto_expired", archivedAt }),
    );
  }
  for (const tour of toRestore) {
    transaction.patch(tour._id, (patch) =>
      patch.set({ isArchived: false }).unset(["archivedAt", "archiveReason"]),
    );
  }

  await transaction.commit();

  return { today, archived: toArchive.map(label), restored: toRestore.map(label) };
}
