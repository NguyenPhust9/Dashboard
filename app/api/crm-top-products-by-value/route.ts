import { NextRequest, NextResponse } from 'next/server';
import { isProductMonth } from '@/lib/crm-top-products';
import { isProductValueSnapshot } from '@/lib/crm-top-products-by-value';
import type { ProductValueResult } from '@/lib/crm-top-products-by-value';
import { supabaseRestRequest } from '@/lib/supabase';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get('month');
  const headers = { 'Cache-Control': 'no-store' };
  if (!isProductMonth(month)) return NextResponse.json({ snapshot: null, error: 'Tháng không hợp lệ.' }, { status: 400, headers });
  try {
    const records = await supabaseRestRequest<Array<{ payload?: unknown }>>('amis_top_products_by_value_snapshots', {
      query: `select=payload&period_month=eq.${month}-01&limit=1`,
    });
    const payload = records[0]?.payload;
    const result: ProductValueResult = isProductValueSnapshot(payload) && payload.month === month
      ? { snapshot: payload }
      : { snapshot: null, error: 'Chưa có hàng hóa bán chạy theo giá trị từ AMIS CRM cho tháng này.' };
    return NextResponse.json(result, { headers });
  } catch {
    return NextResponse.json({ snapshot: null, error: 'Không thể đọc hàng hóa bán chạy theo giá trị từ AMIS CRM.' }, { status: 503, headers });
  }
}
