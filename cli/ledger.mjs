/**
 * FlawGate Private On-Device Wisdom Ledger Store (`cli/ledger.mjs`)
 * 100% local in `~/.flawgate/ledger.json`. Zero cloud calls, zero telemetry.
 */

import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { normalizeLedger, recordLedgerEvent, formatLedgerBadge } from '../core/closing.mjs';

export function getLedgerPath() {
  return path.join(os.homedir(), '.flawgate', 'ledger.json');
}

export async function loadLocalLedger() {
  try {
    const raw = await readFile(getLedgerPath(), 'utf8');
    return normalizeLedger(JSON.parse(raw));
  } catch {
    return normalizeLedger(null);
  }
}

export async function saveLocalLedger(ledger) {
  const normalized = normalizeLedger(ledger);
  const filePath = getLedgerPath();
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
  return { filePath, ledger: normalized };
}

export async function recordLocalLedgerEvent(event) {
  const current = await loadLocalLedger();
  const updated = recordLedgerEvent(current, event);
  await saveLocalLedger(updated);
  return { ledger: updated, badge: formatLedgerBadge(updated) };
}

export async function clearLocalLedger() {
  const filePath = getLedgerPath();
  await rm(filePath, { force: true });
  return filePath;
}
