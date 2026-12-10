'use client';

import { useEffect, useState } from 'react';
import type { StaffResult, StaffSnapshot } from '@/lib/crm-excellent-staff';
import type { CustomerResult, CustomerSnapshot } from '@/lib/crm-top-customers';
import type { ProductResult, ProductSnapshot } from '@/lib/crm-top-products';
import type { ProductValueResult, ProductValueSnapshot } from '@/lib/crm-top-products-by-value';
import type { ReorderSuggestions } from '@/lib/reorder-suggestions';
import { createRankingRefresh, subscribeToRankingUpdates } from '@/lib/ranking-realtime';
import { overviewMockData as data } from './overview-mock-data';
import styles from './overview-details.module.css';

const money = (value: number) => (value / 1_000_000).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const staffColors = ['#ff6636', '#83ae97', '#4587df', '#d952d7', '#9fcb28', '#7a6af1', '#ef9d00'];
const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return `${words[0]?.[0] ?? ''}${words.length > 1 ? words[words.length - 1][0] : ''}`.toLocaleUpperCase('vi-VN');
};
const readTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Chưa xác định' : date.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
  });
};

export default function OverviewDetails({ month }: { month: string }) {
  const [staffState, setStaffState] = useState<{ month: string; snapshot: StaffSnapshot | null; error?: string; loading: boolean }>({ month, snapshot: null, loading: true });
  const [customerState, setCustomerState] = useState<{ month: string; snapshot: CustomerSnapshot | null; error?: string; loading: boolean }>({ month, snapshot: null, loading: true });
  const [productState, setProductState] = useState<{ month: string; snapshot: ProductSnapshot | null; error?: string; loading: boolean }>({ month, snapshot: null, loading: true });
  const [productValueState, setProductValueState] = useState<{ month: string; snapshot: ProductValueSnapshot | null; error?: string; loading: boolean }>({ month, snapshot: null, loading: true });
  const [reorderState, setReorderState] = useState<{ data: ReorderSuggestions | null; error?: string; loading: boolean }>({ data: null, loading: true });
  const [showAllOverdue, setShowAllOverdue] = useState(false);
  const [inactiveDays, setInactiveDays] = useState(30);
  const inactiveRows = data.inactiveDealers.filter(row => row.days >= inactiveDays);
  const staff: typeof staffState = staffState.month === month ? staffState : { month, snapshot: null, loading: true };
  const customers: typeof customerState = customerState.month === month ? customerState : { month, snapshot: null, loading: true };
  const products: typeof productState = productState.month === month ? productState : { month, snapshot: null, loading: true };
  const productsByValue: typeof productValueState = productValueState.month === month ? productValueState : { month, snapshot: null, loading: true };

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch('/api/reorder-suggestions', { cache: 'no-store', signal: controller.signal });
        const result = await response.json() as ReorderSuggestions & { error?: string };
        if (!response.ok) throw new Error(result.error || 'Chưa tải được gợi ý nhập hàng.');
        if (active) setReorderState({ data: result, loading: false });
      } catch (error) {
        if (!active || (error instanceof Error && error.name === 'AbortError')) return;
        setReorderState(previous => ({ ...previous, loading: false,
          error: error instanceof Error ? error.message : 'Chưa tải được gợi ý nhập hàng.' }));
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5 * 60_000);
    return () => { active = false; window.clearInterval(timer); controller?.abort(); };
  }, []);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    setProductValueState({ month, snapshot: null, loading: true });
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch(`/api/crm-top-products-by-value?month=${encodeURIComponent(month)}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('Không đọc được hàng hóa bán chạy theo giá trị từ CRM.');
        const result = await response.json() as ProductValueResult;
        if (!active) return;
        setProductValueState({ month, snapshot: result.snapshot?.month === month ? result.snapshot : null, error: result.error, loading: false });
      } catch (error) {
        if (!active || (error instanceof Error && error.name === 'AbortError')) return;
        setProductValueState(previous => ({ ...previous, month, loading: false, error: error instanceof Error ? error.message : 'Không đọc được hàng hóa bán chạy theo giá trị từ CRM.' }));
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => { active = false; window.clearInterval(timer); controller?.abort(); };
  }, [month]);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    setProductState({ month, snapshot: null, loading: true });
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch(`/api/crm-top-products?month=${encodeURIComponent(month)}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('Không đọc được hàng hóa bán chạy từ dữ liệu CRM.');
        const result = await response.json() as ProductResult;
        if (!active) return;
        setProductState({ month, snapshot: result.snapshot?.month === month ? result.snapshot : null, error: result.error, loading: false });
      } catch (error) {
        if (!active || (error instanceof Error && error.name === 'AbortError')) return;
        setProductState(previous => ({ ...previous, month, loading: false, error: error instanceof Error ? error.message : 'Không đọc được hàng hóa bán chạy từ dữ liệu CRM.' }));
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => { active = false; window.clearInterval(timer); controller?.abort(); };
  }, [month]);

  useEffect(() => {
    let active = true;
    setStaffState({ month, snapshot: null, loading: true });

    const refresh = createRankingRefresh(async signal => {
      setStaffState(previous => ({ ...previous, loading: true }));
      try {
        const response = await fetch(`/api/crm-excellent-staff?month=${encodeURIComponent(month)}`, { cache: 'no-store', signal });
        const result: StaffResult = await response.json();
        if (!active) return;
        if (!result.snapshot || result.snapshot.month !== month || !Array.isArray(result.snapshot.rows)) {
          throw new Error(result.error || 'Chưa lấy được danh sách từ AMIS CRM.');
        }
        setStaffState({ month, snapshot: result.snapshot, error: result.error || (!response.ok ? 'AMIS CRM chưa cập nhật được dữ liệu mới.' : undefined), loading: false });
      } catch (error) {
        if (!active) return;
        setStaffState(previous => ({
          month,
          snapshot: previous.month === month ? previous.snapshot : null,
          error: error instanceof Error && error.name !== 'AbortError' ? error.message : 'Kết nối AMIS CRM quá thời gian chờ.',
          loading: false,
        }));
      }
    });

    refresh.refresh();
    const unsubscribe = subscribeToRankingUpdates(month, 'staff', refresh.refresh);
    return () => {
      active = false;
      unsubscribe();
      refresh.stop();
    };
  }, [month]);

  useEffect(() => {
    let active = true;
    setCustomerState({ month, snapshot: null, loading: true });

    const refresh = createRankingRefresh(async signal => {
      setCustomerState(previous => ({ ...previous, loading: true }));
      try {
        const response = await fetch(`/api/crm-top-customers?month=${encodeURIComponent(month)}`, { cache: 'no-store', signal });
        const result: CustomerResult = await response.json();
        if (!active) return;
        if (!result.snapshot || result.snapshot.month !== month || !Array.isArray(result.snapshot.rows)) {
          throw new Error(result.error || 'Chưa lấy được danh sách khách hàng từ AMIS CRM.');
        }
        setCustomerState({ month, snapshot: result.snapshot, error: result.error || (!response.ok ? 'AMIS CRM chưa cập nhật được dữ liệu mới.' : undefined), loading: false });
      } catch (error) {
        if (!active) return;
        setCustomerState(previous => ({
          month,
          snapshot: previous.month === month ? previous.snapshot : null,
          error: error instanceof Error && error.name !== 'AbortError' ? error.message : 'Kết nối AMIS CRM quá thời gian chờ.',
          loading: false,
        }));
      }
    });

    refresh.refresh();
    const unsubscribe = subscribeToRankingUpdates(month, 'customers', refresh.refresh);
    return () => {
      active = false;
      unsubscribe();
      refresh.stop();
    };
  }, [month]);

  return <section className={styles.overview} aria-label="Chi tiết điều hành">
    <div className={styles.mockLabel}><span>Các ô còn lại: dữ liệu mẫu</span><small>Đơn vị tiền các ô mẫu: triệu đồng</small></div>
    <div className={styles.pair}>
      <article className={styles.card} aria-label="Nhân viên xuất sắc">
        <header className={styles.heading}>
          <h2>Nhân viên xuất sắc</h2>
        </header>
        {staff.snapshot ? (staff.snapshot.rows.length ? <ol className={styles.staffList}>
          {staff.snapshot.rows.map((row, index) => <li key={row.id} className={styles.staffRow}>
            <span className={styles.staffAvatar} style={{ backgroundColor: staffColors[index % staffColors.length] }} aria-hidden="true">{initials(row.name)}</span>
            <div className={styles.staffIdentity}><strong>{index + 1}. {row.name}</strong><span>{row.organizationUnit}</span></div>
            <strong className={styles.staffRevenue}>{row.revenue.toLocaleString('vi-VN')}</strong>
          </li>)}
        </ol> : <p className={styles.staffEmpty}>Không có nhân viên trong kỳ đã chọn.</p>) : <p className={styles.staffEmpty} role="status">{staff.loading ? 'Đang tải từ AMIS CRM…' : 'Chưa lấy được dữ liệu nhân viên từ AMIS CRM.'}</p>}
        <div className={styles.staffSource}>
          <span>{staff.snapshot?.source || 'AMIS CRM · Nhân viên xuất sắc'} · {month.split('-').reverse().join('/')} · Đơn vị: đồng</span>
          {staff.snapshot && <span>{staff.error ? 'Bản lưu gần nhất' : 'Đọc lúc'}: {readTime(staff.snapshot.generatedAt)}{staff.loading ? ' · Đang cập nhật…' : ''}</span>}
          {staff.error && <span className={styles.staffError} role="status">{staff.error}{staff.snapshot ? ' Đang hiển thị bản lưu của kỳ đã chọn.' : ''}</span>}
        </div>
      </article>

      <article className={styles.card} aria-label="Top đại lý doanh số">
        <header className={styles.heading}>
          <h2>Top đại lý doanh số</h2>
        </header>
        {customers.snapshot ? (customers.snapshot.rows.length ? <ol className={styles.customerList}>
          {customers.snapshot.rows.map((row, index) => <li key={row.id} className={styles.customerRow}>
            <div className={styles.staffIdentity}><strong>{index + 1} {row.name}</strong><span>{row.code}</span></div>
            <strong className={styles.staffRevenue}>{row.revenue.toLocaleString('vi-VN')}</strong>
          </li>)}
        </ol> : <p className={styles.staffEmpty}>Không có khách hàng trong kỳ đã chọn.</p>) : <p className={styles.staffEmpty} role="status">{customers.loading ? 'Đang tải từ AMIS CRM…' : 'Chưa lấy được dữ liệu khách hàng từ AMIS CRM.'}</p>}
        <div className={styles.staffSource}>
          <span>{customers.snapshot?.source || 'AMIS CRM · KH có doanh số cao nhất'} · {month.split('-').reverse().join('/')} · Đơn vị: đồng</span>
          {customers.snapshot && <span>{customers.error ? 'Bản lưu gần nhất' : 'Đọc lúc'}: {readTime(customers.snapshot.generatedAt)}{customers.loading ? ' · Đang cập nhật…' : ''}</span>}
          {customers.error && <span className={styles.staffError} role="status">{customers.error}{customers.snapshot ? ' Đang hiển thị bản lưu của kỳ đã chọn.' : ''}</span>}
        </div>
      </article>
    </div>

    <div className={styles.pair}>
      <article className={`${styles.card} ${styles.warning}`}>
        <header className={styles.heading}>
          <h2>Đại lý không phát sinh đơn</h2>
          <div className={styles.dayFilter} role="group" aria-label="Số ngày không phát sinh đơn">{[30, 60, 90].map(days => <button type="button" key={days} aria-pressed={inactiveDays === days} onClick={() => setInactiveDays(days)}>{days}</button>)}<span>ngày</span></div>
        </header>
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-label="Đại lý không phát sinh đơn">
            <thead><tr><th>Đại lý</th><th>Phụ trách</th><th className={styles.number}>Số ngày</th><th className={styles.number}>Đơn gần nhất</th></tr></thead>
            <tbody>{inactiveRows.map(row => <tr key={row.name}>
              <td className={styles.name}>{row.name}</td><td className={styles.name}>{row.owner}</td>
              <td className={`${styles.number} ${styles.alert}`}>{row.days}</td><td className={styles.number}>{row.lastOrder}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </article>

      <article className={`${styles.card} ${styles.danger}`}>
        <header className={styles.heading}><h2>Công nợ quá hạn theo đại lý</h2><button type="button" aria-expanded={showAllOverdue} onClick={() => setShowAllOverdue(value => !value)}>{showAllOverdue ? 'Thu gọn' : 'Chi tiết'}</button></header>
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-label="Công nợ quá hạn theo đại lý">
            <thead><tr><th>Đại lý</th><th className={styles.number}>Quá hạn</th><th className={styles.number}>Tuổi nợ</th><th>Phụ trách</th></tr></thead>
            <tbody>{data.overdueDealers.slice(0, showAllOverdue ? undefined : 4).map(row => <tr key={row.name}>
              <td className={styles.name}>{row.name}</td><td className={`${styles.number} ${styles.alert}`}>{money(row.amount)}</td>
              <td className={styles.number}>{row.age}</td><td className={styles.name}>{row.owner}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </article>
    </div>

    <div className={styles.trio}>
      <article className={styles.card}>
        <header className={styles.heading}><h2>Hàng hóa bán chạy theo số lượng</h2></header>
        {products.snapshot?.rows.length ? <ol className={styles.productList}>
          {products.snapshot.rows.map((row, index) => <li key={row.id} className={styles.productRow}>
            <div className={styles.productIdentity}><strong>{index + 1}. {row.name}</strong><span>{row.code}</span></div>
            <div className={styles.productQuantity}><strong>{row.quantity.toLocaleString('vi-VN')}</strong><span>{row.unit}</span></div>
          </li>)}
        </ol> : <p className={styles.staffEmpty} role="status">{products.loading ? 'Đang tải hàng hóa bán chạy…' : 'Chưa có số lượng hàng hóa bán chạy cho tháng đã chọn.'}</p>}
        <div className={styles.staffSource}>
          <span>AMIS CRM · Hàng hóa bán chạy theo số lượng · {month.split('-').reverse().join('/')}</span>
          {products.snapshot && <span>Đọc lúc: {readTime(products.snapshot.generatedAt)}</span>}
          {products.error && <span className={styles.staffError} role="status">{products.error}</span>}
        </div>
      </article>

      <article className={styles.card}>
        <header className={styles.heading}><h2>Hàng hóa bán chạy theo giá trị</h2></header>
        {productsByValue.snapshot?.rows.length ? <ol className={styles.productList}>
          {productsByValue.snapshot.rows.map((row, index) => <li key={row.id} className={styles.productRow}>
            <div className={styles.productIdentity}><strong>{index + 1}. {row.name}</strong><span>{row.code}</span></div>
            <div className={styles.productQuantity}><strong>{row.revenue.toLocaleString('vi-VN')}</strong></div>
          </li>)}
        </ol> : <p className={styles.staffEmpty} role="status">{productsByValue.loading ? 'Đang tải hàng hóa bán chạy…' : 'Chưa có giá trị hàng hóa bán chạy cho tháng đã chọn.'}</p>}
        <div className={styles.staffSource}>
          <span>AMIS CRM · Hàng hóa bán chạy theo giá trị · {month.split('-').reverse().join('/')}</span>
          {productsByValue.snapshot && <span>Đọc lúc: {readTime(productsByValue.snapshot.generatedAt)} · Đơn vị: đồng</span>}
          {productsByValue.error && <span className={styles.staffError} role="status">{productsByValue.error}</span>}
        </div>
      </article>

      <article className={styles.card} aria-label="Gợi ý nhập hàng">
        <header className={styles.heading}><h2>Gợi ý nhập hàng</h2><a href="https://tonkho-abraham.vercel.app/" target="_blank" rel="noopener noreferrer">Xem tất cả</a></header>
        <p className={styles.reorderIntro}>Dựa trên tồn kho hiện tại và lượng bán trung bình để dự trữ {reorderState.data?.reserveMonths ?? 2} tháng.</p>
        {reorderState.data ? (reorderState.data.items.length ? <>
          <p className={styles.reorderCount}>{reorderState.data.total.toLocaleString('vi-VN')} sản phẩm cần nhập · hiển thị 5 sản phẩm đầu</p>
          <ol className={styles.reorderList}>{reorderState.data.items.slice(0, 5).map((item, index) => <li key={`${item.model}-${index}`} className={styles.reorderRow}>
            {item.thumbnail && <img className={styles.reorderThumbnail} src={item.thumbnail} alt="" loading="lazy" />}
            <div className={styles.reorderIdentity}><strong>{item.model}</strong><span>Tồn kho: {item.stock.toLocaleString('vi-VN')} · Bán TB/tháng: {item.averageMonthlySales.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</span></div>
            <div className={styles.reorderQuantity}><span>Cần nhập</span><strong>{item.reorderQuantity.toLocaleString('vi-VN')}</strong></div>
          </li>)}</ol>
        </> : <p className={styles.staffEmpty}>Tồn kho hiện tại đang đủ mức dự trữ.</p>)
          : <p className={styles.staffEmpty} role="status">{reorderState.loading ? 'Đang tải gợi ý nhập hàng…' : 'Chưa tải được gợi ý nhập hàng.'}</p>}
        <div className={styles.staffSource}>
          <span>Nguồn: website Tồn kho Abraham · tồn kho hiện tại, không theo tháng đã chọn</span>
          {reorderState.data && <span>Cập nhật kho: {readTime(reorderState.data.inventoryUpdatedAt)}</span>}
          {reorderState.error && <span className={styles.staffError} role="status">{reorderState.error}{reorderState.data ? ' Đang hiển thị bản đã tải gần nhất.' : ''}</span>}
        </div>
      </article>
    </div>
  </section>;
}
