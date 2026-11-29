"""Validate the acceptance evidence index; does not execute the recorded tests.

python scripts/verify-v3-evidence.py --artifacts-dir .local/release
"""
from pathlib import Path
import argparse
import hashlib
import json
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--artifacts-dir', type=Path, required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
folder = root / 'docs/aceite-v3'

def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

matrix = read(folder / 'matriz.json')
assert len(matrix['requisitos']) == 79
assert len(matrix['testes']) == 46
assert len(matrix['dimensoes']) == 12
tests = {t['id']: t for t in matrix['testes']}
assert set(tests) == {f'T{i:02}' for i in range(1, 47)}
for test in tests.values():
    assert test['estado'] == 'aprovado', test['id']
    assert test['artefatos'], test['id']
    for name in test['artefatos'] + test.get('provas_executaveis', []):
        assert (root / name).is_file(), name
    for sub in test.get('subprovas', []):
        assert sub['estado'] == 'aprovado', (test['id'], sub)
for req in matrix['requisitos']:
    assert req['estado'] == 'aprovado', req['id']
    assert req['testes'] and req['evidencias_execucao'], req['id']
    for test in req['testes']:
        assert tests[test]['estado'] == 'aprovado', (req['id'], test)
    for name in req['arquivos'] + req['evidencias_execucao'] + req.get('testes_adicionados_ou_ampliados', []):
        assert (root / name).is_file(), name
for dimension in matrix['dimensoes']:
    assert dimension['avaliacao_atual'] == 'Boa base' and not dimension['pendencias']
    assert all(r['estado'] == 'aprovado' for r in matrix['requisitos'] if r['dimensao_id'] == dimension['id'] and r['obrigatorio'])
candidate = read(folder / 'candidata.json')
assert candidate['producao']['publicada'] and candidate['producao']['edgeVersion'] == 10
assert len(candidate['migracoes']) == 8
for artifact in candidate['artefatos']:
    path = args.artifacts_dir / artifact['name']
    raw = path.read_bytes()
    assert len(raw) == artifact['bytes'] and hashlib.sha256(raw).hexdigest() == artifact['sha256'], str(path)
    assert artifact['identidade']['dirty'] is False
for migration in candidate['migracoes']:
    assert hashlib.sha256((root / migration['arquivo']).read_bytes()).hexdigest() == migration['sha256_git'], migration['arquivo']
manifest = read(folder / 'manifesto.json')
names = set()
for entry in manifest['arquivos']:
    raw = (folder / entry['arquivo']).read_bytes()
    assert len(raw) == entry['bytes'] and hashlib.sha256(raw).hexdigest() == entry['sha256'], entry['arquivo']
    assert entry['arquivo'] not in names
    names.add(entry['arquivo'])
actual = {p.relative_to(folder).as_posix() for name in ['evidencias', 'pilotos'] for p in (folder / name).rglob('*') if p.is_file()}
assert names == actual, names.symmetric_difference(actual)
for doc in folder.glob('*.md'):
    for link in re.findall(r'\]\(([^)]+)\)', doc.read_text(encoding='utf-8')):
        if not re.match(r'https?://', link):
            assert (doc.parent / link.split('#')[0]).exists(), (doc.name, link)
for index, revision in enumerate([4, 4, 3]):
    assert read(folder / f'pilotos/published-{index}.json')['package']['revision'] == revision
print(f'PASS evidence index: 79 requirements, 46 acceptances, 12 dimensions; {len(names)} SHA-256 entries; 3 release assets; 8 migrations. Recorded tests are not rerun by this check.')
