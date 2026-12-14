"""Read-only checks of FlawGate's actual distribution. Python 3.10+, no dependencies."""
import argparse
import base64
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import tarfile
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
REPO = 'https://github.com/parasjaveri/flawgate'
API = 'https://api.github.com/repos/parasjaveri/flawgate'
SITE = 'https://parasjaveri.github.io/flawgate/'
HOME = 'https://parasjaveri.com/flawgate/'
MCP = 'https://flawgate-mcp.parasjaveri.workers.dev'
NPM = 'https://registry.npmjs.org/flawgate'
STORE = 'https://chromewebstore.google.com/detail/flawgate-ai-reality-check/oagimmecpblnnmjbahoeohponjlbbncp'
LIMIT = 16 * 1024 * 1024
SKILLS = ['flawgate', 'flawgate-marketing', 'flawgate-foresight']
REQUIRED = ('targets', 'github', 'npm', 'skills', 'pages', 'protocols', 'website',
            'hosted', 'tools', 'zip', 'store', 'chatgpt')


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, stderr=subprocess.DEVNULL)


def read(name):
    return (ROOT / name).read_bytes()


def normalized(content):
    return content.replace(b'\r\n', b'\n')


def get(url, payload=None):
    headers = {'User-Agent': 'FlawGate-Distribution/1.0', 'Cache-Control': 'no-cache',
               'Accept-Language': 'en-US,en;q=0.8'}
    if payload:
        headers.update({'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream'})
    req = Request(url, json.dumps(payload).encode() if payload else None, headers)
    for attempt in range(2):
        try:
            with urlopen(req, timeout=15) as response:
                if urlsplit(response.url).hostname != urlsplit(url).hostname:
                    raise ValueError('Unexpected destination')
                data = response.read(LIMIT + 1)
                if len(data) > LIMIT:
                    raise ValueError('Response exceeded limit')
                return data
        except (HTTPError, URLError, TimeoutError) as exc:
            if attempt or (isinstance(exc, HTTPError) and exc.code < 500 and exc.code != 429):
                raise
            time.sleep(1)


class Visible(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = False
        self.words = []

    def handle_starttag(self, tag, attrs):
        if tag in ('style', 'script', 'noscript'):
            self.skip = True

    def handle_endtag(self, tag):
        if tag in ('style', 'script', 'noscript'):
            self.skip = False

    def handle_data(self, text):
        if not self.skip:
            self.words.append(text.strip())


def store_result(html, target, record):
    page = Visible()
    page.feed(html)
    text = ' '.join(' '.join(page.words).split())
    found = re.search(r'\bDetails Version ([0-9]+(?:\.[0-9]+){1,3}) Updated\b', text)
    if 'FlawGate' not in text or not found:
        return 'UNKNOWN', 'No recognizable public version in the listing'
    version = found[1]
    if version == target:
        return 'PASS', 'Public listing shows ' + version
    detail = f'Public {version}. Target {target}.'
    if record.get('pending'):
        detail += f" Review queue on {record['reviewedOn']}: {record['pending']}."
    return 'MISMATCH', detail


def plugin_result(record, today, fetch):
    checked = date.fromisoformat(record['reviewedOn'])
    note = f"{record['observed']} on {checked} (target {record['target']})"
    if not 0 <= (today - checked).days <= 7:
        return 'UNKNOWN', 'Refresh the publisher observation. Last record ' + note
    if record['status'] == 'in_review':
        return 'PENDING', 'Publisher reported in review. ' + note
    if record['status'] != 'published' or record['observed'] != record['target']:
        return 'MISMATCH', 'Publication not confirmed for ' + note
    url = record.get('listing') or ''
    if record.get('tested') is not True or not re.fullmatch(
            r'https://chatgpt\.com/(?:apps?|plugins?)/[A-Za-z0-9_./-]+', url):
        return 'UNKNOWN', 'Need a public listing and an independent account smoke test'
    page = Visible()
    page.feed(fetch(url).decode())
    if not re.search(r'\bFlawGate\b', ' '.join(page.words), re.I):
        return 'UNKNOWN', 'Could not confirm FlawGate on the public listing'
    return 'PASS', 'Listing reachable. Publisher attested version and account test ' + note


def verdict(rows):
    return 'COMPLETE' if (sorted(r['id'] for r in rows) == sorted(REQUIRED)
                          and all(r['status'] == 'PASS' for r in rows)) else 'INCOMPLETE'


def package_files(blob, integrity):
    actual = 'sha512-' + base64.b64encode(hashlib.sha512(blob).digest()).decode()
    if actual != integrity:
        raise ValueError('Archive SHA-512 differs from npm registry')
    result = {}
    with tarfile.open(fileobj=io.BytesIO(blob), mode='r:gz') as tar:
        for member in tar:
            if not member.isfile():
                continue
            if member.size > LIMIT or member.name in result:
                raise ValueError('Invalid package entry')
            result[member.name] = tar.extractfile(member).read()
    return {k.removeprefix('package/'): v for k, v in result.items() if k.startswith('package/')}


def same_files(files, lookup, names):
    return [n for n in names if n not in files or normalized(files[n]) != normalized(lookup(n))]


def verify_zip(blob, local, target):
    if blob != local:
        return 'MISMATCH', 'Downloaded bytes differ from tracked build'
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        info = json.loads(archive.read('manifest.json'))
        if archive.testzip() or info['version'] != target or info['name'] != 'FlawGate':
            return 'MISMATCH', 'Archive or manifest does not match ' + target
        for name in ('panel.bundle.js', 'background.js', 'panel.html', 'panel.css'):
            if not archive.read(name):
                return 'MISMATCH', 'Empty file ' + name
    return 'PASS', target + ' · matching ZIP and manifest · SHA-256 ' + hashlib.sha256(blob).hexdigest()[:16]


def compare_site(paths, fetch):
    def check(path):
        url = SITE + ('' if path == 'index.html' else path)
        try:
            return 'match' if normalized(fetch(url)) == normalized(read('docs/' + path)) else 'different'
        except Exception:
            return 'unknown'
    with ThreadPoolExecutor(4) as pool:
        checks = list(zip(paths, pool.map(check, paths)))
    bad = [p + ' (' + state + ')' for p, state in checks if state != 'match']
    if bad:
        return ('MISMATCH' if any(st == 'different' for _, st in checks) else 'UNKNOWN',
                'Check ' + ', '.join(bad))
    return 'PASS', f'All {len(paths)} public files match this checkout'


def probe_tools(fetch):
    def call(method, params):
        result = json.loads(fetch(MCP + '/mcp', {'jsonrpc': '2.0', 'id': 1, 'method': method, 'params': params}))
        return result['result']
    server = call('initialize', {'protocolVersion': '2025-03-26', 'capabilities': {},
                                 'clientInfo': {'name': 'FlawGateReleaseCheck', 'version': '1'}})
    names = {t['name'] for t in call('tools/list', {})['tools']}
    if not {'preflight', 'grade_draft'} <= names:
        return 'MISMATCH', 'Required MCP tools were not both advertised'
    a = call('tools/call', {'name': 'preflight', 'arguments': {
        'query': 'We pay USD 29400 per year for 40 seats. Only 24 are active. Should we renew?'}})
    b = call('tools/call', {'name': 'grade_draft', 'arguments': {
        'draft_text': 'Please confirm the price for 24 seats before Friday.'}})
    data = a['structuredContent']
    if (server['serverInfo']['version'] != VERSION or data['engineVersion'] != VERSION
            or a.get('isError') or b.get('isError') or not b.get('content') or not data['ok']
            or data['evaluation']['metrics']['annual_unused_seat_waste'] != 11760):
        return 'MISMATCH', 'Wrong MCP version, tool error or unexpected renewal calculation'
    return 'PASS', VERSION + ' · both tools responded · USD 11,760 unused capacity'


VERSION = json.loads(read('package.json'))['version']


def audit(expected, fetch=get):
    now = datetime.now(timezone.utc)
    config = json.loads(read('release/channels.json'))
    chrome, chat = config['chrome'], config['chatgpt']
    target = chrome['target']
    download = 'assets/FlawGate-Chrome-' + target + '.zip'
    rows = []
    tag = 'v' + VERSION
    release_files = {}
    skill_names = [f'{folder}skills/{skill}/SKILL.md' for folder in ('', 'plugin/') for skill in SKILLS]

    def record(key, label, link, check):
        try:
            state, detail = check()
        except HTTPError as exc:
            state, detail = 'UNKNOWN', 'HTTP ' + str(exc.code) + ' · check the destination and retry'
        except (KeyError, ValueError, FileNotFoundError, zipfile.BadZipFile, tarfile.TarError) as exc:
            state, detail = 'UNKNOWN', 'Missing or invalid evidence (' + type(exc).__name__ + ')'
        except Exception as exc:
            state, detail = 'UNKNOWN', type(exc).__name__ + ' · retry or inspect manually'
        rows.append(dict(id=key, channel=label, url=link, status=state, detail=detail))

    def plan():
        if expected != tag or config['release'] != VERSION:
            return 'MISMATCH', f'Expected {expected}, package {tag}, channel plan {config["release"]}'
        if not re.fullmatch(r'\d+\.\d+\.\d+', VERSION) or not re.fullmatch(
                re.escape(VERSION) + r'(?:\.\d+)?', target):
            return 'MISMATCH', 'Check the stable release and Chrome version mapping'
        if not re.fullmatch(r'\d+\.\d+\.\d+', chat['target']):
            return 'MISMATCH', 'Missing plugin target'
        return 'PASS', f'{tag} · Chrome {target} · ChatGPT {chat["target"]}'

    def github():
        latest = json.loads(fetch(API + '/releases/latest'))
        if latest['tag_name'] != tag or latest['draft'] or latest['prerelease']:
            return 'MISMATCH', f'Latest release {latest["tag_name"]}. Expected {tag}.'
        sha = json.loads(fetch(API + '/commits/' + tag))['sha']
        local = git('rev-parse', '--verify', 'refs/tags/' + tag + '^{}').decode().strip()
        if local != sha or json.loads(git('show', local + ':package.json'))['version'] != VERSION:
            return 'MISMATCH', 'Public tag, local tag and package metadata disagree'
        return 'PASS', tag + ' · verified source ' + sha[:12]

    def npm():
        latest = json.loads(fetch(NPM + '/latest'))
        if latest['name'] != 'flawgate' or latest['version'] != VERSION:
            return 'MISMATCH', 'npm latest points to ' + latest['version']
        url = NPM + '/-/flawgate-' + VERSION + '.tgz'
        if latest['dist']['tarball'] != url:
            return 'MISMATCH', 'Unexpected npm archive location'
        files = package_files(fetch(url), latest['dist']['integrity'])
        pkg = json.loads(files['package.json'])
        if pkg['name'] != 'flawgate' or pkg['version'] != VERSION:
            return 'MISMATCH', 'Wrong archive identity'
        release_files.update(files)
        names = git('ls-tree', '-r', '--name-only', tag, '--', 'cli', 'core', 'mcp',
                    'skills', 'plugin', 'schemas', 'server.json').decode().splitlines()
        # Compare published runtime files with the actual release, never run npm code.
        sources = [n for n in names if n.endswith(('.mjs', '.js', '.json', 'SKILL.md', 'openai.yaml'))]
        if not set(skill_names + ['cli/index.mjs', 'core/index.mjs']) <= set(sources):
            return 'MISMATCH', 'Required runtime or skill files missing from source tag'
        with tarfile.open(fileobj=io.BytesIO(git('archive', tag)), mode='r:') as archive:
            diff = same_files(files, lambda path: archive.extractfile(path).read(), sources)
        if diff:
            return 'MISMATCH', 'Archive differs from release tag in ' + ', '.join(diff[:8])
        return 'PASS', f'latest {VERSION} · SHA-512 verified · {len(sources)} source files match {tag}'

    def skills():
        if not release_files:
            return 'UNKNOWN', 'Verified npm archive unavailable'
        changed = same_files(release_files, read, skill_names)
        if changed:
            return 'MISMATCH', 'Current source differs from npm in ' + ', '.join(changed)
        if any(('v' + VERSION + ' ').encode() not in release_files[n] for n in skill_names):
            return 'MISMATCH', 'Skill version labels need review'
        return 'PASS', 'All three skills and their plugin copies match the published package'

    def pages():
        names = ['index.html', 'examples.html', 'install.html', 'whats-new.html', 'packs.html', 'leaderboard.html',
                 'stress-test.html', 'first-look.html', 'pilot.html', 'architecture.css', 'edition.css', 'edition.js',
                 'summit.js', 'summit.css', 'launch.css', 'skills.js', 'skills.css', 'challenge.mjs', 'challenge.css', 'assets/challenges.mjs', 'assets/skill-glass.webp', 'assets/foresight.mjs', 'assets/commitments.mjs',
                 'assets/silkglass/glide.js', 'assets/silkglass/ink.js', 'assets/silkglass/eclipse.js', 'assets/silkglass/waves.js', 'waves.css',
                 'assets/test-phone.png', 'assets/test-wide.png', 'og-flawgate-skills.png',
                 'first-look.js', 'assets/test-gallery-phone.png', 'assets/test-gallery-wide.png',
                 'preflight.js', 'assets/preflight.mjs', 'assets/continuity.mjs',
                 'assets/flawgate-architecture.mp4', 'assets/flawgate-demo.mp4']
        if download.encode() not in read('docs/install.html') or VERSION.encode() not in read('docs/install.html'):
            return 'MISMATCH', 'Update the installation page version and Chrome ZIP link'
        return compare_site(names, fetch)

    def protocols():
        index = read('docs/checks/index.txt').decode()
        entries = set(re.findall(re.escape(SITE) + r'(checks/[\w-]+\.txt)', index))
        names = sorted('checks/' + path.name for path in (ROOT / 'docs/checks').glob('*.txt'))
        if entries != set(names) - {'checks/index.txt', 'checks/llms-snippet.txt'} or not entries:
            return 'MISMATCH', 'Directory and local protocol files disagree'
        stale = [path for path in [*entries, 'checks/index.txt']
                 if not re.search(r'\bv' + re.escape(VERSION) + r'\b', read('docs/' + path).decode().splitlines()[0])]
        if stale:
            return 'MISMATCH', 'Stale protocol labels in ' + ', '.join(sorted(stale))
        return compare_site(names, fetch)

    def site():
        page = fetch(HOME).decode()
        if not all(marker in page for marker in ['id="fg-live-checker"', 'href="' + SITE + '"',
                                                  'href="' + SITE + 'install.html"']):
            return 'MISMATCH', 'Missing checker, homepage link or setup link'
        return 'PASS', 'Checker anchor and links to the homepage and installation guide present'

    def hosted():
        health = json.loads(fetch(MCP + '/health'))
        spec = json.loads(fetch(MCP + '/openapi.json'))
        versions = [health['version'], health['server']['version'], spec['info']['version']]
        if (not health['ok'] or health['mcpEndpoint'] != MCP + '/mcp' or set(versions) != {VERSION}):
            return 'MISMATCH', 'Check health, endpoint and versions ' + ', '.join(versions)
        return 'PASS', 'Health, server and OpenAPI report ' + VERSION

    record('targets', 'Release targets', REPO + '/blob/main/release/channels.json', plan)
    record('github', 'GitHub release', REPO + '/releases/latest', github)
    record('npm', 'npm latest and archive', 'https://www.npmjs.com/package/flawgate', npm)
    record('skills', 'Skill contents', REPO + '/tree/main/skills', skills)
    record('pages', 'GitHub Pages', SITE, pages)
    record('protocols', 'Published checks', SITE + 'checks/index.txt', protocols)
    record('website', 'Personal site', HOME, site)
    record('hosted', 'Hosted service', MCP + '/health', hosted)
    record('tools', 'MCP tools', MCP + '/mcp', lambda: probe_tools(fetch))
    record('zip', 'Manual Chrome build', SITE + download,
           lambda: verify_zip(fetch(SITE + download), read('docs/' + download), target))
    record('store', 'Chrome Web Store', STORE,
           lambda: store_result(fetch(STORE + '?hl=en').decode(), target, chrome))
    record('chatgpt', 'ChatGPT plugin', 'https://chatgpt.com/plugins',
           lambda: plugin_result(chat, now.date(), fetch))
    return dict(version=VERSION, revision=git('rev-parse', 'HEAD').decode().strip(),
                checked=now.isoformat(timespec='seconds'), status=verdict(rows), channels=rows)


def markdown(report):
    rows = report['channels']
    count = sum(r['status'] == 'PASS' for r in rows)
    lines = [f"# FlawGate {report['version']} distribution · {report['status']}", '',
             f"Checked {report['checked']} · source {report['revision'][:12]} · {count}/{len(rows)} passed.",
             '', '| Channel | Result | Evidence |', '|---|---|---|']
    for row in rows:
        detail = row['detail'].replace('|', '/').replace('\n', ' ')
        lines.append(f"| [{row['channel']}]({row['url']}) | {row['status']} | {detail} |")
    lines.extend(['', 'A pending review, mismatch or missing check keeps distribution incomplete. '
                  'A package can be published while the wider rollout remains open. '
                  'This report does not measure adoption or AI effectiveness.', ''])
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--expected', default='v' + VERSION)
    parser.add_argument('--out', type=Path, default=ROOT / 'dist' / 'distribution')
    args = parser.parse_args()
    report = audit(args.expected)
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / 'distribution.json').write_text(json.dumps(report, indent=2) + '\n', 'utf8')
    summary = markdown(report)
    (args.out / 'distribution.md').write_text(summary, 'utf8')
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf8') as stream:
            stream.write(summary)
    print(summary)
    return 0 if report['status'] == 'COMPLETE' else 2


if __name__ == '__main__':
    sys.exit(main())
