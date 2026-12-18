/**
 * Build a "template" copy of a tour: all reusable content is kept (itinerary,
 * hotels, images, highlights, inclusions…) while everything that must be
 * decided again for a new departure is cleared.
 *
 * Cleared: slug, dates, duration, prices (incl. room pricing, package prices,
 * early bird), booking deadline, archive state, featured flag.
 * Result is a DRAFT, so it cannot go live until required fields are filled in.
 */

type SanityObject = Record<string, unknown>

const SYSTEM_FIELDS = ['_id', '_rev', '_createdAt', '_updatedAt', '_originalId'] as const

const CLEARED_FIELDS = [
  'slug',
  'startDate',
  'endDate',
  'durationDays',
  'priceFrom',
  'roomPricing',
  'earlyBirdDiscount',
  'isArchived',
  'archivedAt',
  'archiveReason',
  'allowBookingWhenArchived',
] as const

function isObject(value: unknown): value is SanityObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Re-key array items so Sanity does not see duplicate `_key`s across documents. */
function withFreshKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) =>
      isObject(item) && '_key' in item
        ? { ...(withFreshKeys(item) as SanityObject), _key: crypto.randomUUID().slice(0, 12) }
        : withFreshKeys(item),
    )
  }
  if (isObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, withFreshKeys(entry)]))
  }
  return value
}

export function buildTourTemplate(source: SanityObject): SanityObject {
  const copy: SanityObject = { ...source }

  for (const field of [...SYSTEM_FIELDS, ...CLEARED_FIELDS]) {
    delete copy[field]
  }

  const title = typeof copy.title === 'string' ? copy.title : 'Tour'

  const specialNotes = isObject(copy.specialNotes) ? { ...copy.specialNotes } : undefined
  if (specialNotes) {
    delete specialNotes.deadline
  }

  const packages = Array.isArray(copy.packages)
    ? copy.packages.map((pkg) => (isObject(pkg) ? { ...pkg, price: '' } : pkg))
    : undefined

  const template: SanityObject = {
    ...copy,
    _type: 'tour',
    title: `${title} (copy)`,
    isFeatured: false,
    isArchived: false,
    ...(specialNotes ? { specialNotes } : {}),
    ...(packages ? { packages } : {}),
  }

  return withFreshKeys(template) as SanityObject
}
