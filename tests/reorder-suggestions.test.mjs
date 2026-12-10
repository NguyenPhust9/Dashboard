import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReorderSuggestions } from '../lib/reorder-suggestions.ts';

const response = {
  inventory_updated_at: '2026-12-10T09:04:15.285615Z',
  reserve_months: 2,
  returned_items: 1,
  items: [{ model: 'ROAD12', category: 'Xe đạp 12', stock: 2,
    average_monthly_sales: 129.5, reorder_quantity: 257,
    image_thumb_url: '/media/products/abc/thumb.webp' }],
};

test('keeps the inventory site recommendation and its current-stock timestamp', () => {
  const result = parseReorderSuggestions(response);
  assert.equal(result.inventoryUpdatedAt, response.inventory_updated_at);
  assert.equal(result.reserveMonths, 2);
  assert.deepEqual(result.items[0], {
    model: 'ROAD12', category: 'Xe đạp 12', stock: 2,
    averageMonthlySales: 129.5, reorderQuantity: 257,
    thumbnail: 'https://tonkho-abraham.vercel.app/media/products/abc/thumb.webp',
  });
});

test('rejects incomplete inventory responses instead of showing misleading quantities', () => {
  assert.throws(() => parseReorderSuggestions({ ...response, returned_items: 2 }));
  assert.throws(() => parseReorderSuggestions({ ...response, items: [{ ...response.items[0], reorder_quantity: null }] }));
});
