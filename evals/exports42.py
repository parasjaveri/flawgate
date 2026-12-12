"""Small offline fixtures. No application, OOXML template, or third-party dependencies."""
import io
import json
import sys
import zipfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'cli'))
from discover import extract


def archive(files):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for path, data in files.items():
            z.writestr(path, data)
    return buf.getvalue()


def workbook(n=3, note=1, formula='SUM(B1:B2)'):
    return archive({
        'xl/workbook.xml': '<workbook xmlns:r="rel"><sheet r:id="1" name="Inputs"/><sheet r:id="2" name="Results"/></workbook>',
        'xl/_rels/workbook.xml.rels': '<rels><r Id="1" Target="worksheets/i.xml"/><r Id="2" Target="worksheets/o.xml"/></rels>',
        'xl/worksheets/i.xml': f'<s><c r="A1"><v>{n}</v></c><c r="A2"><v>{note}</v></c></s>',
        'xl/worksheets/o.xml': f'<s><c r="B1"><f>Inputs!$A$1*2</f></c><c r="C1"><f>{formula}</f></c></s>'})


def document(heading='Overview', clause='Payment due within 30 days.'):
    return archive({'word/document.xml': f'<d><p><t>{heading}</t></p><p><t>{clause}</t></p></d>'})


if __name__ == '__main__':
    if len(sys.argv)>1:
        Path(sys.argv[1]).write_bytes(document())
    else:
        base=extract(workbook(), '.xlsx')
        assert base==extract(workbook(note=5), '.xlsx')
        changed=extract(workbook(n=4), '.xlsx')
        assert len(base)==2 and all(base[k]!=changed[k] for k in base)
        for text in ['INDIRECT("B1")', 'C1', '[other]A1', 'SUM(A:A)']:
            try:
                extract(workbook(formula=text), '.xlsx')
            except ValueError:
                continue
            raise AssertionError('Unresolved expression')
        original=extract(document(), '.docx')
        assert original==extract(document('Welcome'), '.docx')
        assert original!=extract(document(clause='Payment due in 45 days.'), '.docx')
        print(json.dumps({'passed':True}))
