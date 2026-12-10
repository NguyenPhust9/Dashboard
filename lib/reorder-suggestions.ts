export interface ReorderSuggestion {
  model: string;
  category: string;
  thumbnail: string | null;
  stock: number;
  averageMonthlySales: number;
  reorderQuantity: number;
}

export interface ReorderSuggestions {
  inventoryUpdatedAt: string;
  reserveMonths: number;
  total: number;
  items: ReorderSuggestion[];
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function parseReorderSuggestions(value: unknown): ReorderSuggestions {
  if (!record(value) || !Array.isArray(value.items)
    || typeof value.inventory_updated_at !== 'string' || !Number.isFinite(Date.parse(value.inventory_updated_at))
    || !nonnegative(value.reserve_months) || !Number.isInteger(value.reserve_months)
    || !nonnegative(value.returned_items) || !Number.isInteger(value.returned_items)
    || value.returned_items !== value.items.length) {
    throw new Error('Dữ liệu gợi ý nhập hàng không hợp lệ.');
  }

  const items = value.items.map((item): ReorderSuggestion => {
    if (!record(item) || typeof item.model !== 'string' || !item.model.trim()
      || typeof item.category !== 'string' || !nonnegative(item.stock)
      || !nonnegative(item.average_monthly_sales) || !nonnegative(item.reorder_quantity)) {
      throw new Error('Dữ liệu sản phẩm cần nhập không hợp lệ.');
    }
    return {
      model: item.model,
      category: item.category,
      thumbnail: typeof item.image_thumb_url === 'string' && item.image_thumb_url.startsWith('/media/products/')
        ? `https://tonkho-abraham.vercel.app${item.image_thumb_url}` : null,
      stock: item.stock,
      averageMonthlySales: item.average_monthly_sales,
      reorderQuantity: item.reorder_quantity,
    };
  });
  return {
    inventoryUpdatedAt: value.inventory_updated_at,
    reserveMonths: value.reserve_months,
    total: value.returned_items,
    items,
  };
}
