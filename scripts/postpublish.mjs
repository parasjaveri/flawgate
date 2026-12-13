// npm already accepted the package. A pending store review must not prompt a second publish.
import { spawnSync } from 'node:child_process';

const result = spawnSync('python', ['scripts/distribution.py'], { stdio: 'inherit' });
if (result.status !== 0) {
  const reason = result.status === 2 ? 'Distribution is incomplete.' : 'Distribution could not be verified.';
  console.warn('npm publication finished. ' + reason +
    ' Do not republish to retry this check. Run npm run release:audit with Python 3.10+ and a full checkout.');
}
