// Bundle only the prompt decision code. No hook dispatcher, filesystem or model calls.
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
process.chdir(root);
const tmp=await mkdtemp('site-build-');
try {
  for (const name of ['codex-entry','codex-submit']) {
    const raw=await readFile('cli/'+name+'.mjs','utf8');
    const cut=raw.indexOf(name==='codex-entry'?'export async function dispatch()':'if (process.argv[1]');
    if(cut<0) throw Error('CLI entry changed. Review browser boundary.');
    const source=raw.slice(0,cut).replace("import { pathToFileURL } from 'node:url';",'').replace('import { dispatch, ','import { ');
    await writeFile(tmp+'/'+name+'.mjs',source);
  }
  execFileSync(process.platform==='win32'?'npx.cmd':'npx',['-y','esbuild@0.28.2',tmp+'/codex-submit.mjs','--bundle','--platform=browser','--target=es2022','--format=esm','--minify','--outfile=docs/assets/preflight.mjs'],{stdio:'inherit',shell:process.platform==='win32'});
} finally {await rm(tmp,{recursive:true,force:true});}
