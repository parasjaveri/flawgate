"""Compare selected structural properties without executing the submitted files."""
import json
import sys
import hashlib
import zipfile
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from io import BytesIO


def unique(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("duplicate keys")
    return obj


def xml(z, name):
    data = z.read(name)
    if b'\0' in data or b'<!DOCTYPE' in data.upper() or b'<!ENTITY' in data.upper():
        raise ValueError("unsupported declaration")
    return ET.fromstring(data)


def properties(data, suffix):
    if suffix == '.json':
        spec = json.loads(data, object_pairs_hook=unique)
        if not str(spec.get('openapi', '')).startswith('3.'):
            raise ValueError("OpenAPI 3 only")
        props = {}
        for path, group in spec['paths'].items():
            for method, op in group.items():
                if method in ['get', 'put', 'post', 'patch', 'delete', 'head', 'options', 'trace']:
                    props[method+' '+path] = sorted(op['responses'])
        return 'OpenAPI operations and declared response codes', props
    with zipfile.ZipFile(BytesIO(data)) as z:
        files = z.infolist()
        if len(files)>5000 or len(set(z.namelist())) != len(files) or sum(x.file_size for x in files)>80000000:
            raise ValueError("unsupported archive")
        if suffix == '.docx':
            doc = xml(z, 'word/document.xml')
            lines = [''.join(t.text or '' for t in p.findall('.//{*}t')) for p in doc.findall('.//{*}p')]
            lines = [' '.join(p.split()) for p in lines if p.strip()]
            return 'Exact main-document paragraph text, occurrence count and order', lines
        if suffix != '.xlsx':
            raise ValueError("unsupported export")
        sheets = xml(z, 'xl/workbook.xml').findall('.//{*}sheet')
        rels = {r.attrib['Id']:r.attrib['Target'] for r in xml(z,'xl/_rels/workbook.xml.rels')}
        formulas = {}
        for sheet in sheets:
            key = next(attr for attr in sheet.attrib if attr.endswith('}id'))
            name = rels[sheet.attrib[key]]
            path = name.lstrip('/') if name.startswith('/') else 'xl/'+name
            if not re.fullmatch(r'xl/worksheets/[^/]+\.xml',path):
                raise ValueError("unsupported sheet")
            for cell in xml(z, path).findall('.//{*}c'):
                formula = cell.find('{*}f')
                if formula is not None:
                    if not formula.text or formula.attrib.get('t','normal')!='normal':
                        raise ValueError("complex formula")
                    k = sheet.attrib['name']+'!'+cell.attrib['r']
                    if k in formulas:
                        raise ValueError("duplicate formula")
                    formulas[k]=formula.text
        return 'Formula text at the original sheet and cell', formulas


def measure(before, after):
    a,b=Path(before),Path(after)
    if a.resolve()==b.resolve() or a.suffix.lower()!=b.suffix.lower() or max(a.stat().st_size,b.stat().st_size)>25000000:
        raise ValueError("incompatible artifacts")
    old,new=a.read_bytes(),b.read_bytes()
    scope,base=properties(old,a.suffix.lower())
    _,candidate=properties(new,b.suffix.lower())
    if not base:
        raise ValueError("no properties")
    if isinstance(base,list):
        # A subsequence check preserves duplicates. It intentionally allows insertions.
        ix=0
        for paragraph in candidate:
            if ix<len(base) and paragraph==base[ix]:
                ix+=1
        changed=[] if ix==len(base) else [ix+1]
    else:
        changed=[i+1 for i,(k,v) in enumerate(base.items()) if candidate.get(k)!=v]
    return dict(state='failed' if changed else 'passed',decision='repair' if changed else 'accept',
                scope=scope,properties=len(base),mismatchOrdinals=changed[:20],
                before=hashlib.sha256(old).hexdigest(),after=hashlib.sha256(new).hexdigest(),
                evidenceKind='measured',basis='exact structural comparison')


if __name__=='__main__':
    try:
        result=measure(*sys.argv[1:])
    except Exception:
        result=dict(state='unverified',decision='escalate',reason='Unsupported, missing or ambiguous files or empty baseline.')
    print(json.dumps(result))
