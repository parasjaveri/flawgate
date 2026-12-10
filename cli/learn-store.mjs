/**
 * Local Scoped Lessons Store (`cli/learn-store.mjs`, v2.3.0)
 * Persists user-owned FlawGate lessons and golden style anchors strictly on local disk
 * at `~/.flawgate/lessons.json` (zero cloud sync, human-readable JSON).
 */

import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { normalizeLessonsStore } from '../core/index.mjs';

export function getLessonsPath() {
  return path.join(os.homedir(), '.flawgate', 'lessons.json');
}

export async function loadLocalLessons() {
  try {
    const raw = await readFile(getLessonsPath(), 'utf8');
    return normalizeLessonsStore(JSON.parse(raw));
  } catch {
    return normalizeLessonsStore({});
  }
}

export async function saveLocalLessons(store) {
  const normalized = normalizeLessonsStore(store);
  const filePath = getLessonsPath();
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
  return { filePath, store: normalized };
}

export async function addLocalLesson({ scopeType, scopeId, text }) {
  const store = await loadLocalLessons();
  const id = `${scopeType}-${scopeId}-${Date.now().toString(36)}`;
  store.rules.push({
    id,
    scopeType: scopeType === 'doc' ? 'doc' : 'arena',
    scopeId: String(scopeId).trim().toLowerCase(),
    text: String(text).trim(),
    createdAt: new Date().toISOString(),
  });
  return saveLocalLessons(store);
}

export async function setLocalAnchor({ scopeType, scopeId, text, label }) {
  const store = await loadLocalLessons();
  const key = `${scopeType === 'doc' ? 'doc' : 'arena'}:${String(scopeId).trim().toLowerCase()}`;
  store.anchors[key] = {
    text: String(text).trim(),
    label: label || key,
    updatedAt: new Date().toISOString(),
  };
  return saveLocalLessons(store);
}

export async function clearLocalLessons() {
  const filePath = getLessonsPath();
  await rm(filePath, { force: true });
  return filePath;
}
