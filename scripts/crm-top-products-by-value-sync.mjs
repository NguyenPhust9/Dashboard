import nextEnv from '@next/env';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isProductValueSnapshot } from '../lib/crm-top-products-by-value.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
nextEnv.loadEnvConfig(root);

async function sourceConfig() {
  const path = process.env.BIKEFORCE_AMIS_ENV_FILE
    || (process.env.AMIS_ACCOUNTING_OVERVIEW_FILE && resolve(dirname(process.env.AMIS_ACCOUNTING_OVERVIEW_FILE), '.env'));
  if (!path) return {};
  const content = await readFile(path, 'utf8');
  return Object.fromEntries(content.replace(/^\uFEFF/, '').split(/\r?\n/).flatMap(line => {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    return match ? [[match[1], match[2].trim().replace(/^(['"])(.*)\1$/, '$2')]] : [];
  }));
}

async function main() {
  const source = await sourceConfig();
  const syncUrl = process.env.DASHBOARD_PRODUCTS_VALUE_SYNC_URL
    || (process.env.DASHBOARD_REPORT26_SYNC_URL || source.DASHBOARD_REPORT26_SYNC_URL || '').replace(/\/amis-report-sync$/, '/amis-top-products-by-value-sync');
  const secret = process.env.AMIS_REPORT_SYNC_SECRET || source.DASHBOARD_REPORT_SYNC_SECRET;
  if (!syncUrl || !secret) throw new Error('Thiếu URL hoặc khóa đồng bộ hàng hóa theo giá trị.');
  const args = [resolve(root, 'scripts/crm-top-products-by-value-read.mjs')];
  const monthArg = process.argv.indexOf('--month');
  if (monthArg >= 0) args.push('--month', process.argv[monthArg + 1] || '');
  let stdout;
  try {
    ({ stdout } = await promisify(execFile)(process.execPath, args, {
      cwd: root, timeout: 180000, windowsHide: true, maxBuffer: 256 * 1024,
    }));
  } catch (error) {
    let status;
    try { status = JSON.parse(error.stdout)?.code; } catch { /* Keep diagnostics private. */ }
    if (status === 'AUTH_REQUIRED') throw Object.assign(new Error('Phiên AMIS CRM cần đăng nhập lại.'), { code: status });
    throw new Error('Không đọc được ô Hàng hóa bán chạy theo giá trị từ AMIS CRM.');
  }
  const snapshot = JSON.parse(stdout.trim());
  if (!isProductValueSnapshot(snapshot)) throw new Error('Dữ liệu hàng hóa theo giá trị không hợp lệ.');
  const response = await fetch(syncUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-amis-report-sync-secret': secret },
    body: JSON.stringify(snapshot), signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Không lưu được hàng hóa theo giá trị lên Dashboard (HTTP ${response.status()}).`);
  await mkdir(resolve(root, 'data'), { recursive: true });
  await writeFile(resolve(root, `data/crm-top-products-by-value-${snapshot.month}.json`), JSON.stringify(snapshot), 'utf8');
  console.log(`Đã đồng bộ ${snapshot.rows.length} hàng hóa theo giá trị từ AMIS CRM, tháng ${snapshot.month}.`);
}

main().catch(error => {
  if (error?.code === 'AUTH_REQUIRED') console.log(JSON.stringify({ code: 'AUTH_REQUIRED' }));
  console.error(error instanceof Error ? error.message : 'Không đồng bộ được hàng hóa theo giá trị.');
  process.exitCode = 1;
});
