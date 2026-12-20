import { NextResponse } from 'next/server';

// 交易靜態檔轉接：資料在私人 repo，後端以專用金鑰 (TRADES_STATIC_KEY) 提供。
// 金鑰只留在 Vercel 伺服器端環境變數，不進瀏覽器。只放行三種固定路徑。
export const dynamic = 'force-dynamic';

const BACKEND = process.env.TRADES_BACKEND_URL || 'https://qapi.vincewidget.top';

function resolveTarget(p: string): string | null {
  if (p === 'summary.json') return 'summary';
  if (p === 'latest_trades.json') return 'latest';
  const m = p.match(/^by-month\/(\d{4}-(?:0[1-9]|1[0-2]))\.json$/);
  return m ? `by-month/${m[1]}` : null;
}

export async function GET(_req: Request, { params }: { params: { path: string[] } }) {
  const target = resolveTarget((params.path || []).join('/'));
  if (!target) return NextResponse.json({ detail: 'not found' }, { status: 404 });
  const key = process.env.TRADES_STATIC_KEY || '';
  if (!key) return NextResponse.json({ detail: 'trades proxy not configured' }, { status: 500 });
  try {
    const r = await fetch(`${BACKEND}/api/trades/static/${target}`, {
      headers: { 'x-monitor-key': key },
      cache: 'no-store',
    });
    if (r.status === 404) return NextResponse.json({ detail: 'not found' }, { status: 404 });
    if (!r.ok) return NextResponse.json({ detail: `backend ${r.status}` }, { status: 502 });
    return new NextResponse(await r.text(), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch {
    return NextResponse.json({ detail: 'backend unreachable' }, { status: 502 });
  }
}
