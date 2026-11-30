"""Summarize the saved matrix without masking findings; run on Hermes."""
import json
from collections import Counter
from pathlib import Path

root = Path('docs/pass3')
rows = json.loads((root / 'ui-matrix.json').read_text())
configs = Counter(f"{r['w']}x{r['h']} {r['lang']} {r['scale']}" for r in rows)
logs = Counter(line for r in rows for line in r.get('logs', []))
dom = Counter((p['kind'], p['at'], p.get('text', '')) for r in rows for p in r.get('audit', []))
controls = [dict(config=f"{r['w']} {r['lang']} {r['scale']} {r['name']}", **p) for r in rows for p in r.get('checks', {}).get('rows', [])]
raw = [f"{r['w']} {r['lang']} {r['scale']} {r['name']}" for r in rows if r.get('checks', {}).get('raw') or r.get('checks', {}).get('overflow')]
canvas = [dict(config=f"{r['w']} {r['lang']} {r['scale']} {r['name']}", issues=r['checks']['canvas']) for r in rows if r.get('checks', {}).get('canvas')]
hud_outside = [dict(config=f"{r['w']} {r['lang']} {r['scale']} {r['name']}", pieces={key:value for key,value in r['checks']['hud']['outside'].items() if value>2}) for r in rows if any(value>2 for value in r.get('checks', {}).get('hud', {}).get('outside', {}).values())]
viewport_outside = []
for row in rows:
    hud = row.get('checks', {}).get('hud', {})
    screen = hud.get('screen', {})
    pieces = {name:box for name,box in hud.get('pieces', {}).items()
              if box['x'] < -1 or box['y'] < -1 or box['x'] + box['w'] > screen['w'] + 1 or box['y'] + box['h'] > screen['h'] + 1}
    if pieces:
        viewport_outside.append(dict(config=f"{row['w']} {row['lang']} {row['scale']} {row['name']}", pieces=pieces))
errors = {line:count for line,count in logs.items() if line.startswith(('error:', 'pageerror:', 'HTTP ', 'requestfailed:'))}
shots = list((root / 'shots/ui').glob('*.jpg'))
summary = dict(screens=len(rows), configurations=dict(configs), logs=dict(logs), application_errors=errors, dom=[dict(kind=k[0],at=k[1],text=k[2],count=n) for k,n in dom.items()], controls=controls, raw_or_page_overflow=raw, canvas=canvas, hud_slot_overflow=hud_outside, hud_viewport_overflow=viewport_outside, screenshots=len(shots), screenshot_bytes=sum(p.stat().st_size for p in shots))
(root / 'ui-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps(summary,ensure_ascii=False,indent=2))
