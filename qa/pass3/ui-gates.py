"""Run release gates sequentially; never more than one heavy child."""
import os, subprocess, json, pathlib, time, sys
os.environ['PATH']='/home/claude/.local/node-v22.23.4-linux-x64/bin:'+os.environ['PATH']
out=pathlib.Path('docs/pass3/gates-ui');out.mkdir(parents=True,exist_ok=True)
commands=[('types',['npx','tsc','--noEmit']),('lint',['npm','run','lint']),('vitest',['npx','vitest','run','--maxWorkers=2']),('balance',['npm','run','sim:balance']),('difficulty',['npm','run','sim:difficulty']),('items',['npm','run','sim:items','--','--workers=2']),('heroes',['npm','run','sim:heroes']),('build',['npm','run','build'])]
results=[]
for name,cmd in commands:
 print('Starting '+name,flush=True);start=time.monotonic()
 with open(out/(name+'.log'),'w') as log:
  try:r=subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT,timeout=1500);code=r.returncode
  except subprocess.TimeoutExpired:code=124
 lines=(out/(name+'.log')).read_text().splitlines()
 row=dict(name=name,command=' '.join(cmd),exit=code,seconds=round(time.monotonic()-start,1),tail=lines[-8:]);results.append(row)
 (out/'summary.json').write_text(json.dumps(results,indent=2))
 print(json.dumps(row),flush=True)
sys.exit(any(r['exit'] for r in results))
