"""Bounded, offline structural observations. No macros, formula evaluation or remote references."""
import hashlib
import hmac
import json
import os
import re
import sys
import zipfile
from io import BytesIO
from pathlib import Path

# -I disables cwd and user imports. Only load the bundled reader.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from artifact import unique, xml

LIMIT = 5000
VERBS = {'get', 'post', 'patch', 'delete', 'options', 'head', 'put', 'trace'}
COMMITMENT = re.compile(
    r"\b(?:must|shall|will|may not|unless|except|subject to|only if|provided that|"
    r"require[sd]?|obligat\w+|liable|payment|approval|due|within|warranty|valid until|"
    r"prohibited|not permitted|non[- ]?refundable|conditional|agrees? to|termination)\b|"
    r"\d+\s*(?:%|days?\b|months?\b|years?\b|hours?\b)|[$£€₹]\s*\d", re.I)


def check(condition):
    if not condition:
        raise ValueError('unsupported')


def document(z):
    check('word/document.xml' in z.namelist())
    facts = {}
    # Retain ordering and duplicate occurrences within each part.
    for part in sorted(z.namelist()):
        if not re.fullmatch(r'word/(document|header\d+|footer\d+|footnotes|endnotes)\.xml', part):
            continue
        root = xml(z, part)
        for tag in ('del', 'ins', 'moveFrom', 'moveTo', 'altChunk'):
            check(root.find('.//{*}' + tag) is None)
        number = 0
        for p in root.findall('.//{*}p'):
            line = ''.join(x.text or '' for x in p.findall('.//{*}t'))
            line = ' '.join(line.split())
            if COMMITMENT.search(line):
                number += 1
                facts[part + ' obligation ' + str(number)] = line
        if number and ('footer' in part or 'header' in part):
            rels = xml(z, 'word/_rels/document.xml.rels')
            links = {r.get('Id') for r in rels if r.get('Target') in (part[5:], '/' + part)}
            body = xml(z, 'word/document.xml')
            tag = 'footerReference' if 'footer' in part else 'headerReference'
            refs = [i for i, ref in enumerate(body.findall('.//{*}' + tag))
                    if any(k.endswith('}id') and v in links for k, v in ref.attrib.items())]
            check(refs)
            facts[part + ' attachment'] = refs
    return facts


CELL = r'\$?([A-Za-z]{1,3})\$?([1-9]\d{0,6})'
REF = re.compile(r"(?<![\w.])(?:(?:'((?:[^']|'')+)'|([\w.]+))!)?" + CELL +
                 r'(?::' + CELL + r')?(?![\w.(])')


def col(s):
    result = 0
    for c in s.upper():
        result = result*26 + ord(c)-64
    check(result <= 16384)
    return result


def workbook(z):
    sheets = xml(z, 'xl/workbook.xml').findall('.//{*}sheet')
    rels = {r.attrib['Id']: r.attrib['Target'] for r in xml(z, 'xl/_rels/workbook.xml.rels')}
    strings = []
    if 'xl/sharedStrings.xml' in z.namelist():
        strings = [''.join(t.text or '' for t in si.findall('.//{*}t'))
                   for si in xml(z, 'xl/sharedStrings.xml').findall('{*}si')]
    names, values, formulas = set(), {}, {}
    for sheet in sheets:
        name = sheet.attrib['name'].casefold()
        check(name not in names)
        names.add(name)
        key = next(a for a in sheet.attrib if a.endswith('}id'))
        target = rels[sheet.attrib[key]]
        path = target[1:] if target.startswith('/') else 'xl/' + target
        check(re.fullmatch(r'xl/worksheets/[^/]+\.xml', path))
        for cell in xml(z, path).findall('.//{*}c'):
            addr = cell.attrib['r']
            c, r = re.fullmatch(CELL, addr).groups()
            pos = (name, col(c), int(r))
            check(pos not in values and len(values) < 150000)
            formula = cell.find('{*}f')
            if formula is not None:
                check(formula.text and formula.get('t', 'normal') == 'normal')
                formulas[pos] = (name + '!' + addr, formula.text)
                values[pos] = ['formula', formula.text]
                continue
            typ, v = cell.get('t', 'n'), cell.findtext('{*}v')
            if typ == 's':
                check(0 <= int(v) < len(strings))
                typ, v = 'text', strings[int(v)]
            if typ == 'inlineStr':
                typ, v = 'text', ''.join(t.text or '' for t in cell.findall('.//{*}t'))
            values[pos] = [typ, v] if v is not None else None

    memo, active = {}, set()
    budget = [50000]

    def visit(pos):
        if pos in memo:
            return memo[pos]
        if pos not in formulas:
            return values.get(pos)
        check(pos not in active and len(active) < 100)
        active.add(pos)
        expression = formulas[pos][1]
        tokens = re.sub(r'"(?:[^"]|"")*"', '0', expression)
        check(len(tokens) <= 8192 and not re.search(r'\b(?:INDIRECT|OFFSET)\s*\(|[\[\]#]', tokens, re.I))
        rest = REF.sub('0', tokens)
        # Unknown names, whole column ranges, external and dynamic references need separate review.
        rest = re.sub(r'\b[A-Za-z_][\w.]*\s*(?=\()|\b(?:TRUE|FALSE)\b', '', rest, flags=re.I)
        check(not re.search(r'[A-Za-z_!:]', rest))
        deps = []
        for m in REF.finditer(tokens):
            quoted, plain, c, r, c2, r2 = m.groups()
            name = (quoted.replace("''", "'") if quoted else plain or pos[0]).casefold()
            check(name in names)
            x, y, endx, endy = col(c), int(r), col(c2 or c), int(r2 or r)
            check(x <= endx and y <= endy <= 1048576)
            budget[0] -= (endx-x+1)*(endy-y+1)
            check(budget[0] >= 0)
            for a in range(x, endx+1):
                for b in range(y, endy+1):
                    deps.append(visit((name, a, b)))
        active.remove(pos)
        memo[pos] = hashlib.sha256(json.dumps([expression, deps]).encode()).hexdigest()
        return memo[pos]

    return {label: visit(pos) for pos, (label, _) in formulas.items()}


def api(spec):
    check(re.fullmatch(r'3\.[01]\.\d+', spec['openapi']))
    budget = [200000]
    def shape(node, seen=(), role='object'):
        budget[0] -= 1
        check(budget[0] >= 0 and len(seen) <= 50)
        if isinstance(node, list):
            return [shape(v, seen) for v in node]
        if not isinstance(node, dict):
            return node
        out = {}
        for k, v in node.items():
            if role != 'map' and k in {'description', 'summary', 'example', 'examples', 'title', 'externalDocs'}:
                continue
            if k == '$ref' and role != 'map':
                check(v.startswith('#/') and '%' not in v)
                ref = spec
                for key in v[2:].split('/'):
                    ref = ref[key.replace('~1', '/').replace('~0', '~')]
                out[k] = ['cycle', v] if v in seen else shape(ref, seen+(v,))
            elif role != 'map' and k in ('required', 'enum') and isinstance(v, list):
                out[k] = sorted(v, key=str)
            else:
                kind = 'map' if role != 'map' and k in ('properties', 'headers', 'content', 'responses', 'links', 'mapping') else 'object'
                out[k] = shape(v, seen, kind)
        return out

    facts = {}
    for path, group in spec['paths'].items():
        check('$ref' not in group)
        for method, op in group.items():
            if method not in VERBS:
                continue
            check(op.get('responses'))
            facts[method+' '+path] = shape({
                'parameters': group.get('parameters', []),
                'requestBody': op.get('requestBody'),
                'operationParameters': op.get('parameters', []),
                'responses': op['responses'],
                'security': op.get('security', spec.get('security', []))
            })
    return facts


def extract(data, ext):
    if ext == '.json':
        spec = json.loads(data, object_pairs_hook=unique)
        if not isinstance(spec, dict) or 'openapi' not in spec:
            return None
        return api(spec)
    with zipfile.ZipFile(BytesIO(data)) as z:
        files = z.infolist()
        check(len(files) <= 5000 and len(set(z.namelist())) == len(files))
        check(sum(x.file_size for x in files) <= 50000000)
        return document(z) if ext == '.docx' else workbook(z)


def discover(request):
    root = Path(request['root']).resolve(strict=True)
    key = bytes.fromhex(request['key'])
    def digest(value):
        blob = json.dumps(value, sort_keys=True, allow_nan=False).encode()
        return hmac.new(key, blob, hashlib.sha256).hexdigest()
    remaining, count, rows, skipped = 50000000, 0, {}, 0
    for folder, dirs, files in os.walk(root, onerror=lambda e: check(False)):
        here = Path(folder)
        def allowed(name):
            p = here/name
            return (not name.startswith(('.', '~')) and not p.is_symlink()
                    and not getattr(p.lstat(), 'st_file_attributes', 0) & 0x400)
        dirs[:] = sorted(d for d in dirs if d.casefold() not in
                         {'node_modules','vendor','dist','target','build','__pycache__','venv','coverage'} and allowed(d))
        check(len(here.relative_to(root).parts) <= 12)
        count += len(files) + len(dirs)
        check(count <= 10000)
        for name in sorted(files):
            p = here/name
            ext = p.suffix.lower()
            if ext not in {'.json','.xlsx','.docx'} or not allowed(name):
                continue
            check(p.is_file() and p.resolve().is_relative_to(root))
            size = p.stat().st_size
            remaining -= size
            check(remaining >= 0 and size <= 25000000)
            data = p.read_bytes()
            check(len(data) == size)
            rel = p.relative_to(root).as_posix()
            kind = {'.json':'api', '.docx':'document', '.xlsx':'sheet'}[ext]
            try:
                facts = extract(data, ext)
                if facts is None:
                    continue
                check(0 < len(facts) <= LIMIT)
                row = {'kind':kind, 'facts':{digest(k):digest(v) for k,v in facts.items()}}
                if request.get('details'):
                    row['labels'] = {digest(k):k for k in facts}
            except Exception:
                row = {'kind':kind, 'unverified':True}
                skipped += 1
            if request.get('details'):
                row['file'] = rel
            rows[digest(rel)] = row
            check(len(rows) <= 128)
    return {'rows':rows,'unsupported':skipped}


if __name__ == '__main__':
    try:
        print(json.dumps(discover(json.load(sys.stdin))))
    except Exception:
        print('{"incomplete":true}')
