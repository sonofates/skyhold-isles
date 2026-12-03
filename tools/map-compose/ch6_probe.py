"""Read-only geometry helper: list valid final-approach plot candidates before baking."""
import sys
import re
import math
from pathlib import Path

root = Path(__file__).resolve().parents[2]
island = sys.argv[1]
write_seed = '--seed' in sys.argv
sys.argv = ['compose.py', str(root / f'src/data/levels2d/{island}.json'), str(root / 'design/ch6/assets'), '--check-plots']
source = (root / 'tools/map-compose/compose.py').read_text().split('# ---------------------------------------------------------------- checks')[0]
namespace = {'__file__': str(root / 'tools/map-compose/compose.py')}
exec(compile(source, namespace['__file__'], 'exec'), namespace)
valid = []
for y in range(240, 700, 10):
    for x in range(350, 1500, 10):
        if namespace['plot_ok'](x, y):
            continue
        key, arc = namespace['section_of'](x, y)
        if key in namespace['final_sections'] and arc >= namespace['poly_len'](namespace['SECTIONS'][key]) * .75:
            valid.append((x, y))
print('Valid final approach candidates:', len(valid))
pairs = []
for i, a in enumerate(valid):
    for b in valid[i+1:]:
        if namespace['pair_ok'](a, b):
            pairs.append((math.dist(a, b), a, b))
if pairs:
    _, a, b = max(pairs)
    print('PAIR', a, b)
    if write_seed:
        campaign = root / 'tools/map-compose/campaign.json'
        text = campaign.read_text()
        start = text.index(f'  "{island}": {{')
        end = text.find('\n  }', start)
        entry = text[start:end]
        line = f'    "seedPlots": [[{a[0]}, {a[1]}], [{b[0]}, {b[1]}]],\n'
        entry = re.sub(r'    "seedPlots":.*\n', '', entry)
        first = entry.index('\n') + 1
        entry = entry[:first] + line + entry[first:]
        campaign.write_text(text[:start] + entry + text[end:])
    sys.exit(0)
sys.exit('No final approach pair; lengthen or move the shared approach.')
