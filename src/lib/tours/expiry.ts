/**
 * Tour lifecycle rules — single source of truth for "is this tour live / bookable?".
 *
 * Pure and isomorphic (no I/O, safe on server, edge and client). Every listing,
 * sitemap, detail page, booking API and the daily cron use these functions, so
 * an expired tour is never shown or bookable even if the cron has not run yet.
 *
 * Rules
 * - A tour expires the calendar day AFTER its `startDate` (departure), evaluated
 *   in BUSINESS_TIME_ZONE. It stays live for the whole departure day.
 * - The check always uses the tour's CURRENT `startDate`. A tour whose date was
 *   moved into the future is active again, whatever flags were stored earlier.
 * - Tours archived by hand (`archiveReason: "manual"`, or `isArchived` with no
 *   reason) stay archived regardless of their dates.
 */

/** TGA Tour and Travel LLC is based in Fort Lauderdale, FL. */
export const BUSINESS_TIME_ZONE = "America/New_York";

export type ArchiveReason = "auto_expired" | "manual";

export type TourStatus = "active" | "expired" | "archived";

export interface TourLifecycleFields {
  /** ISO calendar date, e.g. "2026-12-21". */
  startDate: string;
  isArchived?: boolean;
  archiveReason?: ArchiveReason;
  /** Internal/test tours only: keep booking open while archived. */
  allowBookingWhenArchived?: boolean;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's calendar date ("YYYY-MM-DD") in the business time zone. */
export function getBusinessToday(now: Date = new Date()): string {
  const parts = dateFormatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * True once the departure day is over (today is strictly after `startDate`).
 * An invalid or missing date is treated as NOT expired (fail open for display,
 * fail closed is handled by validation in the CMS schema).
 */
export function isDateExpired(startDate: string | undefined, now: Date = new Date()): boolean {
  if (!startDate || !ISO_DATE.test(startDate)) {
    return false;
  }
  return startDate < getBusinessToday(now);
}

/** Archived by a person (or legacy data without a reason). Never auto-restored. */
export function isManuallyArchived(tour: TourLifecycleFields): boolean {
  return tour.isArchived === true && tour.archiveReason !== "auto_expired";
}

export function getTourStatus(tour: TourLifecycleFields, now: Date = new Date()): TourStatus {
  if (isManuallyArchived(tour)) {
    return "archived";
  }
  if (isDateExpired(tour.startDate, now)) {
    return "expired";
  }
  // Includes `isArchived && archiveReason === "auto_expired"` with a future date:
  // the tour was extended; the cron will clear the stale flags.
  return "active";
}

/** Shown in listings, home page and sitemap. */
export function isTourListed(tour: TourLifecycleFields, now: Date = new Date()): boolean {
  return getTourStatus(tour, now) === "active";
}

/** Accepts new bookings (UI and server-side API checks). */
export function isTourBookable(tour: TourLifecycleFields, now: Date = new Date()): boolean {
  return tour.allowBookingWhenArchived === true || getTourStatus(tour, now) === "active";
}
