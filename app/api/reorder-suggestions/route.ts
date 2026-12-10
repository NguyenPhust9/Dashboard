import { NextResponse } from 'next/server';
import { parseReorderSuggestions } from '@/lib/reorder-suggestions';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const response = await fetch('https://tonkho-abraham.vercel.app/api/reorder-suggestions', {
      cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Inventory API HTTP ${response.status}`);
    const suggestions = parseReorderSuggestions(await response.json());
    return NextResponse.json(suggestions, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Chưa tải được gợi ý nhập hàng từ website kho.' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' },
    });
  }
}
