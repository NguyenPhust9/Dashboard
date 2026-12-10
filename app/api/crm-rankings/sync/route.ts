import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { isStaffMonth } from '@/lib/crm-excellent-staff';
import { vietnamMonth } from '@/lib/amis-webhook';
import { getSupabaseConfig, supabaseRestRequest } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { month?: unknown } | null;
  const month = body?.month;
  const currentMonth = vietnamMonth();
  const oldestMonth = new Date(`${currentMonth}-01T00:00:00.000Z`);
  oldestMonth.setUTCMonth(oldestMonth.getUTCMonth() - 24);
  if (!isStaffMonth(month) || month > currentMonth || month < oldestMonth.toISOString().slice(0, 7)) {
    return NextResponse.json({ error: 'Tháng không hợp lệ.' }, { status: 400 });
  }
  if (!getSupabaseConfig().secretKey) {
    return NextResponse.json({ error: 'Chưa cấu hình hàng đợi đồng bộ CRM.' }, { status: 503 });
  }

  try {
    // The queue deduplicates repeated clicks for 30 seconds by digest.
    const digest = createHash('sha256').update(`dashboard-month:${month}`).digest('hex');
    await supabaseRestRequest('rpc/amis_webhook_enqueue', {
      method: 'POST',
      body: { event_digest: digest, event_months: [`${month}-01`] },
    });
    return NextResponse.json({ queued: true, month }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Không gửi được yêu cầu đồng bộ xếp hạng CRM.' }, { status: 503 });
  }
}
