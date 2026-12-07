"""Generate the readable public question bank from the version used by the app."""
from pathlib import Path
import json
import sys

root = Path(__file__).resolve().parents[1]
bank = json.loads((root / 'src/concrete-bank-data.json').read_text(encoding='utf8'))
lines = ['# Banco de repertório concreto', '',
         f"Versão {bank['version']}. Gerado de [concrete-bank-data.json](../src/concrete-bank-data.json) por `python scripts/document-concrete-bank.py`. Não editar este catálogo à parte do banco.", '',
         'Os dez temas são entradas. Outras coleções ficam dentro deles; nenhuma pergunta exige resposta. Esta leitura não é um percurso obrigatório. Veja o [guia de uso](repertorio-concreto.md).', '']

def text(value):
    return value.replace('|', '\\|').replace('\n', ' ')

def field_label(field):
    result = field['prompt']
    if field['type'] == 'name_list':
        result += ' (Um nome ou descrição por linha; vírgulas não separam registros.)'
    if field.get('hint'):
        result += ' ' + field['hint']
    if field.get('options'):
        result += ' Opções: ' + '; '.join(o['label'] for o in field['options']) + '.'
    return text(result)

for theme in [*bank['themes'], {'id': None, 'label': 'Outra referência'}]:
    lines += ['## ' + theme['label'], '']
    for collection in (c for c in bank['collections'] if c['theme_id'] == theme['id']):
        lines += ['### ' + collection['label'], '', '**Lista:** ' + collection['inventory_prompt'], '',
                  collection['hint'], '', '**Ao abrir uma referência:** ' + collection['detail_prompt'], '',
                  '| Aspecto que pode ser marcado | Campos apresentados logo abaixo |', '| --- | --- |']
        lines += ['| ' + text(a['label']) + ' | ' + '<br>'.join(field_label(f) for f in a['fields']) + ' |' for a in collection['aspects']]
        lines += ['']
lines += ['## Interesse, história e uso — facultativos', '', 'Preferência de uso não é autorização de envio.', '']
lines += ['- ' + field_label(f) for f in bank['common_optional']['fields']]
output = '\n'.join(lines) + '\n'
target = root / 'docs/banco-repertorio-concreto.md'
if '--check' in sys.argv:
    assert target.read_text(encoding='utf8') == output, 'Readable bank is out of date; regenerate it.'
else:
    target.write_text(output, encoding='utf8')
print(f"Concrete bank documentation: {len(bank['collections'])} collections")
