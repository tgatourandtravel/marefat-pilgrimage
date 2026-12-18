/**
 * Seed Sanity with the tours from src/data/tours.ts.
 *
 * - Idempotent: uses createIfNotExists with deterministic ids (`tour-<slug>`),
 *   so tours already in Sanity (and any edits made in Studio) are never overwritten.
 * - Tours archived in the static file get `archiveReason`:
 *     "auto_expired" if their start date has already passed, otherwise "manual".
 *
 * Usage:
 *   npm run seed:tours            # create missing tours
 *   npm run seed:tours -- --dry   # print what would be created
 *   npm run seed:tours -- --json  # print the documents as JSON (no writes)
 */
import { createClient } from '@sanity/client'
import { TOURS, type Tour } from '../../src/data/tours'
import { getBusinessToday } from '../../src/lib/tours/expiry'

for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file) // never overrides variables that are already set
  } catch {
    // file not present
  }
}

const dryRun = process.argv.includes('--dry')
const printJson = process.argv.includes('--json')
const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
const token = process.env.SANITY_API_TOKEN

function toDocument(tour: Tour, today: string, nowIso: string): Record<string, unknown> {
  const { slug, images, cardImage, isArchived, ...rest } = tour
  // Internal/test tours stay 'manual' so they are never auto-restored.
  const expired = tour.startDate < today && tour.allowBookingWhenArchived !== true

  return {
    ...rest,
    _id: `tour-${slug}`,
    _type: 'tour',
    slug: { _type: 'slug', current: slug },
    imagePaths: images ?? [],
    ...(cardImage ? { cardImagePath: cardImage } : {}),
    isArchived: isArchived === true,
    ...(isArchived
      ? { archiveReason: expired ? 'auto_expired' : 'manual', archivedAt: nowIso }
      : {}),
    // Sanity array-of-object members need a stable _key
    packages: tour.packages.map((pkg, index) => ({ _key: `pkg-${index}`, ...pkg })),
    ...(tour.exclusiveServices
      ? {
          exclusiveServices: {
            ...tour.exclusiveServices,
            sections: tour.exclusiveServices.sections.map((section, index) => ({
              _key: `section-${index}`,
              ...section,
            })),
          },
        }
      : {}),
  }
}

async function main(): Promise<void> {
  const today = getBusinessToday()
  const nowIso = new Date().toISOString()
  const documents = TOURS.map((tour) => toDocument(tour, today, nowIso))

  if (printJson) {
    console.log(JSON.stringify(documents, null, 2))
    return
  }

  if (dryRun) {
    for (const doc of documents) {
      console.log(`[dry] would create ${String(doc._id)} (archived: ${String(doc.isArchived)}, reason: ${String(doc.archiveReason ?? '-')})`)
    }
    return
  }

  if (!projectId || !token) {
    throw new Error('NEXT_PUBLIC_SANITY_PROJECT_ID and SANITY_API_TOKEN (with write access) are required.')
  }

  const client = createClient({ projectId, dataset, token, apiVersion: '2024-01-01', useCdn: false })

  const existingIds = new Set(
    await client.fetch<string[]>('*[_type == "tour"]._id'),
  )

  let created = 0
  let skipped = 0
  for (const doc of documents) {
    const id = String(doc._id)
    if (existingIds.has(id)) {
      skipped += 1
      console.log(`skip    ${id} (already exists)`)
      continue
    }
    await client.createIfNotExists({ ...doc, _id: id, _type: 'tour' })
    created += 1
    console.log(`created ${id}`)
  }

  console.log(`Done. created=${created} skipped=${skipped} dataset=${projectId}/${dataset}`)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
