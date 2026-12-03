"""Run one QA command against a short-lived Vite DEV server (no build; started and stopped here).

Usage: python3 qa/withDev.py --port=4621 node qa/sunlensshots.mjs --out=/tmp/x
(the QA script gets `--base=http://127.0.0.1:<port>` appended). Starts vite directly (not via npx,
which can orphan the vite child) and refuses a port that is already taken.
"""
import socket
import subprocess
import sys
import time

PORT = 4621
cmd = sys.argv[1:]
if cmd and cmd[0].startswith('--port='):
    PORT = int(cmd[0].split('=', 1)[1])
    cmd = cmd[1:]
cmd += [f'--base=http://127.0.0.1:{PORT}']
try:
    socket.create_connection(('127.0.0.1', PORT), timeout=0.5).close()
    print(f'port {PORT} is already in use: pick another --port')
    sys.exit(2)
except OSError:
    pass
srv = subprocess.Popen(['node', 'node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', str(PORT), '--strictPort'],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(120):
        try:
            socket.create_connection(('127.0.0.1', PORT), timeout=0.5).close()
            break
        except OSError:
            time.sleep(0.5)
    else:
        print('dev server did not start')
        sys.exit(2)
    r = subprocess.run(cmd, capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip().splitlines()
    print('\n'.join(out[-60:]))
    sys.exit(r.returncode)
finally:
    srv.terminate()
    try:
        srv.wait(timeout=10)
    except subprocess.TimeoutExpired:
        srv.kill()
