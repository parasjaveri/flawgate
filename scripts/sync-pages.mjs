// After npm run wiki:build, refresh the published examples from this checkout.
import { readFile, writeFile, readdir, mkdir, copyFile } from 'node:fs/promises';
const src = new URL('../dist/wiki/', import.meta.url);
const dst = new URL('../docs/checks/', import.meta.url);
await mkdir(dst, { recursive: true });
for (const name of await readdir(src)) {
  if (!name.endsWith('.txt')) continue;
  const text = (await readFile(new URL(name, src), 'utf8'))
    .replaceAll('https://parasjaveri.com/flawgate/', 'https://parasjaveri.github.io/flawgate/checks/')
    .replaceAll('https://parasjaveri.github.io/flawgate/checks/)', 'https://parasjaveri.github.io/flawgate/)')
    .split(/\r?\n/).map(line => line.trimEnd()).join('\n').trimEnd();
  await writeFile(new URL(name, dst), text + '\n');
}
await copyFile(new URL('../core/continuity.mjs', import.meta.url),
  new URL('../docs/assets/continuity.mjs', import.meta.url));
