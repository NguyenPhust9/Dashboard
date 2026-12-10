import assert from 'node:assert/strict';
import test from 'node:test';
import { PRODUCT_SOURCE, isProductSnapshot, parseProductRows } from '../lib/crm-top-products.ts';

const apiRows = [
  { ProductID: 20179, ProductName: 'CỤC SẠC CHỐNG NƯỚC', ProductCode: 'PT0207', UsageUnitIDText: 'Cái', Quantity: 120 },
  { ProductID: 21242, ProductName: 'Sạc Charger', ProductCode: 'PT0411', UsageUnitIDText: 'Cái', Quantity: 105 },
];

test('reads the nested AMIS widget response in its returned order', () => {
  const rows = parseProductRows({ Success: true, Data: JSON.stringify({ Success: true, Data: apiRows }) });
  assert.deepEqual(rows.map(row => [row.id, row.code, row.quantity]), [['20179', 'PT0207', 120], ['21242', 'PT0411', 105]]);
});

test('rejects missing quantity and denied responses', () => {
  assert.throws(() => parseProductRows({ IsPermission: false, Data: apiRows }));
  assert.throws(() => parseProductRows({ Data: [{ ...apiRows[0], Quantity: undefined }] }));
});

test('accepts only snapshots for the selected Vietnam calendar month', () => {
  const snapshot = {
    month: '2026-12', generatedAt: '2026-12-10T04:00:00.000Z', source: PRODUCT_SOURCE,
    parameters: {
      organizationUnitId: 1, organizationUnitName: 'VẠN THỊNH', misaCode: '0001',
      fromDate: '2026-11-30T17:00:00.000Z', toDate: '2026-12-31T16:59:59.999Z', displayCount: 5,
    }, rows: parseProductRows({ Data: apiRows }),
  };
  assert.equal(isProductSnapshot(snapshot), true);
  assert.equal(isProductSnapshot({ ...snapshot, month: '2026-11' }), false);
  assert.equal(isProductSnapshot({ ...snapshot, rows: [snapshot.rows[0], snapshot.rows[0]] }), false);
});
