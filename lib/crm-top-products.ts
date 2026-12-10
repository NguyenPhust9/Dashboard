export const PRODUCT_SOURCE = 'AMIS CRM · Hàng hóa bán chạy theo số lượng';

export interface ProductRow {
  id: string;
  name: string;
  code: string;
  unit: string;
  quantity: number;
}

export interface ProductSnapshot {
  month: string;
  generatedAt: string;
  source: typeof PRODUCT_SOURCE;
  parameters: {
    organizationUnitId: number;
    organizationUnitName: string;
    misaCode: string;
    fromDate: string;
    toDate: string;
    displayCount: number;
  };
  rows: ProductRow[];
}

export interface ProductResult { snapshot: ProductSnapshot | null; error?: string }

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

export function isProductMonth(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
}

function isProductRow(value: unknown): value is ProductRow {
  return record(value) && text(value.id) && text(value.name) && text(value.code) && text(value.unit)
    && typeof value.quantity === 'number' && Number.isFinite(value.quantity) && value.quantity >= 0;
}

export function isProductSnapshot(value: unknown): value is ProductSnapshot {
  if (!record(value) || !isProductMonth(value.month) || !text(value.generatedAt)
    || !Number.isFinite(Date.parse(value.generatedAt)) || value.source !== PRODUCT_SOURCE
    || !record(value.parameters) || !Array.isArray(value.rows)) return false;
  const p = value.parameters;
  if (!Number.isSafeInteger(p.organizationUnitId) || (p.organizationUnitId as number) < 0
    || !text(p.organizationUnitName) || !text(p.misaCode) || !text(p.fromDate) || !text(p.toDate)
    || !Number.isSafeInteger(p.displayCount) || (p.displayCount as number) < 1
    || value.rows.length > (p.displayCount as number) || !value.rows.every(isProductRow)
    || new Set(value.rows.map(row => row.id)).size !== value.rows.length) return false;
  const [year, month] = value.month.split('-').map(Number);
  const fromDate = new Date(Date.UTC(year, month - 1, 1, -7)).toISOString();
  const toDate = new Date(Date.UTC(year, month, 1, -7) - 1).toISOString();
  return p.fromDate === fromDate && p.toDate === toDate;
}

/** Keep the order and values returned by AMIS's BestSellingProductByQuantity widget. */
export function parseProductRows(raw: unknown): ProductRow[] {
  let data: unknown = raw;
  for (let depth = 0; depth < 3 && record(data); depth += 1) {
    if (data.Success === false || data.IsPermission === false || data.IsNotPermission === true) {
      throw new Error('AMIS CRM từ chối dữ liệu hàng hóa bán chạy.');
    }
    data = data.Data;
    if (typeof data === 'string') {
      try { data = JSON.parse(data); }
      catch { throw new Error('Dữ liệu hàng hóa AMIS CRM không hợp lệ.'); }
    }
  }
  if (!Array.isArray(data)) throw new Error('AMIS CRM không trả về danh sách hàng hóa.');
  const rows = data.map((item): ProductRow => {
    if (!record(item) || !Number.isSafeInteger(item.ProductID) || (item.ProductID as number) < 1) {
      throw new Error('Hàng hóa AMIS CRM thiếu mã định danh.');
    }
    const row = {
      id: String(item.ProductID), name: item.ProductName, code: item.ProductCode,
      unit: item.UsageUnitIDText, quantity: item.Quantity,
    };
    if (!isProductRow(row)) throw new Error('Hàng hóa AMIS CRM thiếu tên, mã, đơn vị hoặc số lượng.');
    return row;
  });
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Danh sách hàng hóa AMIS CRM bị trùng mã.');
  return rows;
}
