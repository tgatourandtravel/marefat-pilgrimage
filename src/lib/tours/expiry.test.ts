import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getBusinessToday,
  getTourStatus,
  isDateExpired,
  isTourBookable,
  isTourListed,
} from "./expiry";

const at = (iso: string): Date => new Date(iso);

test("business 'today' uses America/New_York, not UTC", () => {
  // 03:00 UTC on Dec 22 is still 22:00 on Dec 21 in New York (EST, UTC-5)
  assert.equal(getBusinessToday(at("2026-12-22T03:00:00Z")), "2026-12-21");
  // 05:00 UTC is exactly local midnight
  assert.equal(getBusinessToday(at("2026-12-22T05:00:00Z")), "2026-12-22");
  // DST: in July New York is UTC-4
  assert.equal(getBusinessToday(at("2026-07-02T03:59:00Z")), "2026-07-01");
  assert.equal(getBusinessToday(at("2026-07-02T04:00:00Z")), "2026-07-02");
});

test("a tour stays live through its departure day and expires the day after", () => {
  const tour = { startDate: "2026-12-21" };
  assert.equal(isDateExpired(tour.startDate, at("2026-12-21T04:59:00Z")), false); // Dec 20 evening ET
  assert.equal(isDateExpired(tour.startDate, at("2026-12-22T03:00:00Z")), false); // Dec 21 22:00 ET (UTC already Dec 22)
  assert.equal(isDateExpired(tour.startDate, at("2026-12-22T05:00:00Z")), true); // Dec 22 00:00 ET
  assert.equal(getTourStatus(tour, at("2026-12-23T12:00:00Z")), "expired");
});

test("expired tours are neither listed nor bookable", () => {
  const tour = { startDate: "2026-12-01" };
  const now = at("2026-12-18T12:00:00Z");
  assert.equal(isTourListed(tour, now), false);
  assert.equal(isTourBookable(tour, now), false);
});

test("extended tour: stale auto_expired flags never hide a future date", () => {
  const extended = { startDate: "2027-02-01", isArchived: true, archiveReason: "auto_expired" as const };
  const now = at("2026-12-18T12:00:00Z");
  assert.equal(getTourStatus(extended, now), "active");
  assert.equal(isTourListed(extended, now), true);
  assert.equal(isTourBookable(extended, now), true);
});

test("manually archived tours stay archived whatever their date", () => {
  const now = at("2026-12-18T12:00:00Z");
  const future = { startDate: "2027-05-01", isArchived: true, archiveReason: "manual" as const };
  const legacy = { startDate: "2027-05-01", isArchived: true }; // no reason => manual
  assert.equal(getTourStatus(future, now), "archived");
  assert.equal(getTourStatus(legacy, now), "archived");
  assert.equal(isTourListed(legacy, now), false);
  assert.equal(isTourBookable(legacy, now), false);
});

test("internal test tour can stay bookable while archived", () => {
  const test = { startDate: "2026-11-25", isArchived: true, allowBookingWhenArchived: true };
  const now = at("2026-12-18T12:00:00Z");
  assert.equal(isTourListed(test, now), false);
  assert.equal(isTourBookable(test, now), true);
});

test("missing or malformed dates do not expire a tour", () => {
  assert.equal(isDateExpired(undefined), false);
  assert.equal(isDateExpired("21/12/2026"), false);
});
