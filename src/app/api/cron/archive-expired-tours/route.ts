import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { isAuthorizedCronRequest } from '@/lib/cron-auth';
import { runAutoArchive } from '@/lib/tours/auto-archive';
import { TOURS_CACHE_TAG } from '@/lib/tours/repository';

export const dynamic = 'force-dynamic';

/**
 * Daily job (vercel.json): archive tours whose start date has passed.
 * Trigger manually:
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/cron/archive-expired-tours
 */
export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await runAutoArchive();

    if (result.archived.length > 0 || result.restored.length > 0) {
      revalidateTag(TOURS_CACHE_TAG);
      revalidatePath('/tours');
      revalidatePath('/');
    }

    console.log(
      `[cron:archive-expired-tours] today=${result.today} archived=${result.archived.length} restored=${result.restored.length}`,
      result.archived.length > 0 ? `archived: ${result.archived.join(', ')}` : '',
    );

    return NextResponse.json({
      ok: true,
      today: result.today,
      archived: result.archived.length,
      restored: result.restored.length,
      archivedSlugs: result.archived,
      restoredSlugs: result.restored,
    });
  } catch (error) {
    console.error('[cron:archive-expired-tours] failed', error);
    // Safe to expose: this route is only reachable with CRON_SECRET.
    const statusCode =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number((error as { statusCode?: unknown }).statusCode) || undefined
        : undefined;
    const message = error instanceof Error ? error.message.slice(0, 200) : 'Unknown error';
    return NextResponse.json(
      { ok: false, error: 'Auto-archive failed', sanityStatus: statusCode, detail: message },
      { status: 500 },
    );
  }
}
