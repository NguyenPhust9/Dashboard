import { NextRequest, NextResponse } from 'next/server';
import { isProductValueSnapshot } from '@/lib/crm-top-products-by-value';
import { matchesSecret } from '@/lib/amis-webhook';
import { getSupabaseConfig, supabaseRestRequest } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (!matchesSecret(request.headers.get('x-amis-report-sync-secret'), process.env.AMIS_REPORT_SYNC_SECRET || '')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const maximumBytes = 1024 * 1024;
  if (Number(request.headers.get('content-length')) > maximumBytes) return NextResponse.json({ error: 'Payload quá lớn.' }, { status: 413 });
  let payload: unknown;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, 'utf8') > maximumBytes) return NextResponse.json({ error: 'Payload quá lớn.' }, { status: 413 });
    payload = JSON.parse(body);
  } catch { return NextResponse.json({ error: 'Payload hàng hóa theo giá trị không hợp lệ.' }, { status: 400 }); }
  if (!isProductValueSnapshot(payload) || Date.parse(payload.generatedAt) > Date.now() + 5 * 60 * 1000) {
    return NextResponse.json({ error: 'Payload hàng hóa theo giá trị không hợp lệ.' }, { status: 400 });
  }
  if (!getSupabaseConfig().secretKey) return NextResponse.json({ error: 'Chưa cấu hình lưu dữ liệu hàng hóa.' }, { status: 503 });
  try {
    await supabaseRestRequest('amis_top_products_by_value_snapshots', {
      method: 'POST', query: 'on_conflict=period_month', prefer: 'resolution=merge-duplicates,return=minimal',
      body: { period_month: `${payload.month}-01`, generated_at: payload.generatedAt, payload, updated_at: new Date().toISOString() },
    });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: 'Không thể lưu hàng hóa theo giá trị.' }, { status: 500 }); }
}
