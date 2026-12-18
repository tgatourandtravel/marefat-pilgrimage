import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTourTemplate } from "../../../sanity/lib/tour-template";

test("template keeps reusable content and clears dates, prices, slug and archive state", () => {
  const source = {
    _id: "tour-x",
    _rev: "abc",
    _type: "tour",
    title: "Umrah 2026",
    slug: { _type: "slug", current: "umrah-2026" },
    startDate: "2026-11-25",
    endDate: "2026-12-01",
    durationDays: 7,
    priceFrom: 1399,
    roomPricing: { quad: 1399 },
    earlyBirdDiscount: { discountedPrice: 1, originalPrice: 2, deadline: "2026-02-10" },
    specialNotes: { deadline: "2026-02-10", limitedSeats: true },
    packages: [{ _key: "a", name: "Standard", price: "$1,599", description: "d" }],
    itinerary: ["Day 1"],
    hotelInfo: "Hotels",
    imagePaths: ["/images/x.png"],
    isArchived: true,
    archiveReason: "auto_expired",
    archivedAt: "2026-12-02T00:00:00Z",
    isFeatured: true,
  };
  const copy = buildTourTemplate(source) as Record<string, unknown>;

  for (const key of ["_id", "_rev", "slug", "startDate", "endDate", "durationDays", "priceFrom", "roomPricing", "earlyBirdDiscount", "archivedAt", "archiveReason"]) {
    assert.equal(key in copy, false, `${key} should be cleared`);
  }
  assert.equal(copy.title, "Umrah 2026 (copy)");
  assert.equal(copy.isArchived, false);
  assert.equal(copy.isFeatured, false);
  assert.deepEqual(copy.itinerary, ["Day 1"]);
  assert.equal(copy.hotelInfo, "Hotels");
  assert.deepEqual(copy.imagePaths, ["/images/x.png"]);
  assert.deepEqual(copy.specialNotes, { limitedSeats: true });
  const pkg = (copy.packages as Array<Record<string, unknown>>)[0];
  assert.equal(pkg.price, "");
  assert.equal(pkg.name, "Standard");
  assert.notEqual(pkg._key, "a");
});
