export const PRODUCT_VALUE_SOURCE = 'AMIS CRM · Hàng hóa bán chạy theo giá trị';

export interface ProductValueRow {
  id: string;
  name: string;
  code: string;
  revenue: number;
}

export interface ProductValueSnapshot {
  month: string;
  generatedAt: string;
  source: typeof PRODUCT_VALUE_SOURCE;
  parameters: {
    organizationUnitId: number;
    organizationUnitName: string;
    misaCode: string;
    fromDate: string;
    toDate: string;
    displayCount: number;
  };
  rows: ProductValueRow[];
}

export interface ProductValueResult { snapshot: ProductValueSnapshot | null; error?: string }

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isProductMonth = (value: unknown): value is string =>
  typeof value === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);

function isValueRow(value: unknown): value is ProductValueRow {
  return record(value) && text(value.id) && text(value.name) && text(value.code)
    && typeof value.revenue === 'number' && Number.isFinite(value.revenue) && value.revenue >= 0;
}

export function isProductValueSnapshot(value: unknown): value is ProductValueSnapshot {
  if (!record(value) || !isProductMonth(value.month) || !text(value.generatedAt)
    || !Number.isFinite(Date.parse(value.generatedAt)) || value.source !== PRODUCT_VALUE_SOURCE
    || !record(value.parameters) || !Array.isArray(value.rows)) return false;
  const p = value.parameters;
  if (!Number.isSafeInteger(p.organizationUnitId) || (p.organizationUnitId as number) < 0
    || !text(p.organizationUnitName) || !text(p.misaCode) || !text(p.fromDate) || !text(p.toDate)
    || !Number.isSafeInteger(p.displayCount) || (p.displayCount as number) < 1
    || value.rows.length > (p.displayCount as number) || !value.rows.every(isValueRow)
    || new Set(value.rows.map(row => row.id)).size !== value.rows.length) return false;
  const [year, month] = value.month.split('-').map(Number);
  return p.fromDate === new Date(Date.UTC(year, month - 1, 1, -7)).toISOString()
    && p.toDate === new Date(Date.UTC(year, month, 1, -7) - 1).toISOString();
}

/** Keep the ranking and revenue returned by CRM's BestSellingProductByRevenue widget. */
export function parseProductValueRows(raw: unknown): ProductValueRow[] {
  let data: unknown = raw;
  for (let depth = 0; depth < 3 && record(data); depth += 1) {
    if (data.Success === false || data.IsPermission === false || data.IsNotPermission === true) {
      throw new Error('AMIS CRM từ chối dữ liệu hàng hóa theo giá trị.');
    }
    data = data.Data;
    if (typeof data === 'string') {
      try { data = JSON.parse(data); }
      catch { throw new Error('Dữ liệu hàng hóa AMIS CRM không hợp lệ.'); }
    }
  }
  if (!Array.isArray(data)) throw new Error('AMIS CRM không trả về danh sách hàng hóa theo giá trị.');
  const rows = data.map((item): ProductValueRow => {
    if (!record(item) || !Number.isSafeInteger(item.ProductID) || (item.ProductID as number) < 1) {
      throw new Error('Hàng hóa AMIS CRM thiếu mã định danh.');
    }
    const row = {
      id: String(item.ProductID), name: item.ProductName, code: item.ProductCode,
      revenue: item.Revenue,
    };
    if (!isValueRow(row)) throw new Error('Hàng hóa AMIS CRM thiếu tên, mã hoặc giá trị.');
    return row;
  });
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Danh sách hàng hóa AMIS CRM bị trùng mã.');
  return rows;
}
