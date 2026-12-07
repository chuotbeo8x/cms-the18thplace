import { NextResponse } from 'next/server';
import { extractVisitorIp, handleGatewayError } from '@/lib/api-utils';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import { getCmsState } from '@/lib/cms-store';
import { fetchLomCatalog } from '@/lib/lom-client';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const locationCode = url.searchParams.get('locationCode');
    const locationId = url.searchParams.get('locationId');
    const spaceId = url.searchParams.get('spaceId');
    const clientIp = extractVisitorIp(req);

    const [catalog, cmsState] = await Promise.all([
      fetchLomCatalog({ locationCode, locationId, spaceId }, { clientIp }),
      getCmsState(),
    ]);
    const merged = mergeLomCatalogWithCms(catalog, cmsState, { includeDraftPosts: false });
    return NextResponse.json(
      {
        generatedAt: merged.generatedAt,
        catalogVersion: merged.catalogVersion,
        sourceMode: merged.sourceMode,
        locations: merged.locations,
        spaces: merged.spaces,
        posts: merged.posts,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}
