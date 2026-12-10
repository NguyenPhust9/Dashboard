import assert from 'node:assert/strict';
import test from 'node:test';
import { PRODUCT_VALUE_SOURCE, isProductValueSnapshot, parseProductValueRows } from '../lib/crm-top-products-by-value.ts';

const apiRows = [
  { ProductID: 20179, ProductName: 'CỤC SẠC CHỐNG NƯỚC', ProductCode: 'PT0207', Revenue: 17384000 },
  { ProductID: 21645, ProductName: 'FU-20 - Hồng Nhạt', ProductCode: 'FU20-HONGNHAT', Revenue: 15360000 },
];

test('keeps the CRM revenue ranking and exact amounts', () => {
  const rows = parseProductValueRows({ Success: true, Data: JSON.stringify({ Success: true, Data: apiRows }) });
  assert.deepEqual(rows.map(row => [row.id, row.code, row.revenue]), [
    ['20179', 'PT0207', 17384000], ['21645', 'FU20-HONGNHAT', 15360000],
  ]);
});

test('rejects denied and malformed CRM revenue responses', () => {
  assert.throws(() => parseProductValueRows({ IsPermission: false, Data: apiRows }));
  assert.throws(() => parseProductValueRows({ Data: [{ ...apiRows[0], Revenue: '17384000' }] }));
});

test('requires the selected Vietnam month and unique products', () => {
  const snapshot = {
    month: '2026-12', generatedAt: '2026-12-10T06:54:53.164Z', source: PRODUCT_VALUE_SOURCE,
    parameters: {
      organizationUnitId: 4, organizationUnitName: 'VẠN THỊNH', misaCode: '0001/0013',
      fromDate: '2026-11-30T17:00:00.000Z', toDate: '2026-12-31T16:59:59.999Z', displayCount: 5,
    }, rows: parseProductValueRows({ Data: apiRows }),
  };
  assert.equal(isProductValueSnapshot(snapshot), true);
  assert.equal(isProductValueSnapshot({ ...snapshot, month: '2026-11' }), false);
  assert.equal(isProductValueSnapshot({ ...snapshot, rows: [snapshot.rows[0], snapshot.rows[0]] }), false);
});
