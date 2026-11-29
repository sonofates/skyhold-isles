"""Send one step file to qa/auditDriver.mjs and print its JSON result.

Usage: python3 qa/auditSend.py <step.js> [--ctl=4474]   |   python3 qa/auditSend.py --quit
"""
import json
import sys
import urllib.request

ctl = 4474
args = [a for a in sys.argv[1:] if not a.startswith('--ctl=')]
for a in sys.argv[1:]:
    if a.startswith('--ctl='):
        ctl = int(a.split('=', 1)[1])
url = f'http://127.0.0.1:{ctl}'
if args and args[0] == '--quit':
    print(urllib.request.urlopen(url + '/quit', data=b'', timeout=30).read().decode())
    sys.exit(0)
src = open(args[0], encoding='utf-8').read()
r = urllib.request.urlopen(url + '/run', data=src.encode('utf-8'), timeout=300).read().decode()
d = json.loads(r)
if 'logs' in d and d['logs']:
    seen = []
    for l in d['logs']:
        if l not in seen:
            seen.append(l)
    d['logs'] = seen[:40]
print(json.dumps(d, indent=1, ensure_ascii=False)[:12000])
