"""Build portable agent skills using only Python's standard library."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
SKILLS = ROOT / 'skills'
OUTPUT = ROOT / 'downloads'
CONTENTS = {
    'verdant-battle-fx': ['references/events.md', 'references/materials.md',
                          'references/storm.json', 'scripts/check-trace.mjs'],
    'verdant-cast-motion': ['scripts/cast.mjs', 'scripts/example.mjs'],
    'verdant-frost-field': ['scripts/field.mjs', 'scripts/example.mjs'],
    'verdant-salvos': ['scripts/salvo.mjs', 'scripts/example.mjs'],
    'verdant-stage-blend': ['scripts/blend.mjs', 'scripts/example.mjs'],
}


def pack(name, recipes):
    path = OUTPUT / (name + '.zip')
    with ZipFile(path, 'w') as z:
        for skill in recipes:
            files = ['LICENSE', 'SKILL.md', 'agents/openai.yaml', *CONTENTS[skill]]
            for filename in files:
                src = SKILLS / skill / filename
                if src.is_symlink() or SKILLS not in src.resolve().parents:
                    raise ValueError('Expected a regular file in skills/')
                item = ZipInfo(skill + '/' + filename, (2026, 1, 1, 0, 0, 0))
                item.create_system = 3
                item.external_attr = 0o100644 << 16
                z.writestr(item, src.read_bytes().replace(b'\r\n', b'\n'), ZIP_DEFLATED, compresslevel=9)
    with ZipFile(path) as z:
        if z.testzip():
            raise RuntimeError('Corrupt skill archive')
        print(path.name, len(z.namelist()), 'files')


if __name__ == '__main__':
    OUTPUT.mkdir(exist_ok=True)
    for slug in CONTENTS:
        pack(slug, [slug])
    pack('verdant-skills', CONTENTS)
