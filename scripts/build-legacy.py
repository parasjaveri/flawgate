"""Collect exact stock file fingerprints from the public v4 series. No local profiles."""
import hashlib, json, re, subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
hashes = set()
for patch in range(7):
    tag = 'v4.0.' + str(patch)

    def source(p):
        return subprocess.check_output(['git', 'show', tag + ':' + p],cwd=root).decode().replace('\r\n','\n')

    def remember(text):
        normalized = re.sub(r'4\.0\.[0-6]\b', '4.0.x', text)
        hashes.add(hashlib.sha256(normalized.encode()).hexdigest())

    for name in subprocess.check_output(['git','ls-tree','-r','--name-only',tag,'skills'],cwd=root).decode().splitlines():
        if name.endswith(('/SKILL.md','/openai.yaml','/logo.svg')):
            remember(source(name))
    init = source('cli/init.mjs')
    for label in ['SLASH_COMMAND_MD','ALWAYS_ON_RULE_BODY']:
        block = init.split('export const ' + label + ' = '+chr(96),1)[1].split(chr(96)+';',1)[0]
        block = block.replace('\\'+chr(96),chr(96)).replace('$'+'{ENGINE_VERSION}',tag[1:])
        for field in ['MARKER_START','MARKER_END','REVIEW_FALLBACK']:
            token = '$'+'{'+field+'}'
            if token in block:
                js = source('core/perspectives.mjs') if field=='REVIEW_FALLBACK' else init
                block = block.replace(token,js.split("const "+field+" = '",1)[1].split("';",1)[0])
        remember(block)
(root/'cli'/'legacy.mjs').write_bytes(('// Generated from tagged stock templates by scripts/build-legacy.py\nexport const legacy = new Set('+json.dumps(sorted(hashes),indent=2)+');\n').encode())
