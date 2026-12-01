"""Apre il gioco in Chrome headless, aspetta, raccoglie la console e salva screenshot.
Uso: python shot.py <url> <out.png> [secondi] [js da eseguire prima dello scatto]"""
import json, subprocess, sys, time, urllib.request, os, base64, tempfile
import websocket
url, out = sys.argv[1], sys.argv[2]
wait = float(sys.argv[3]) if len(sys.argv) > 3 else 25
js = sys.argv[4] if len(sys.argv) > 4 else None
prof = tempfile.mkdtemp(prefix='vgchrome')
p = subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', '--remote-debugging-port=9333',
    f'--user-data-dir={prof}', '--window-size=' + os.environ.get('WIN', '1400,850'), '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu',
    '--autoplay-policy=no-user-gesture-required', '--enable-logging=stderr', '--v=0', 'about:blank'], stdout=subprocess.DEVNULL, stderr=open(out + '.chrome.txt', 'w'))
try:
    for _ in range(50):
        try:
            tabs = json.load(urllib.request.urlopen('http://127.0.0.1:9333/json')); break
        except Exception: time.sleep(0.2)
    tab = next(t for t in tabs if t['type'] == 'page')
    ws = websocket.create_connection(tab['webSocketDebuggerUrl'], timeout=5)
    mid = [0]
    def send(method, **params):
        mid[0] += 1; ws.send(json.dumps({'id': mid[0], 'method': method, 'params': params})); return mid[0]
    logs = []
    def pump(until_id=None, t_end=None):
        while True:
            if t_end and time.time() > t_end: return None
            try: m = json.loads(ws.recv())
            except websocket.WebSocketTimeoutException:
                if until_id is None: continue
                return None
            if m.get('method') == 'Runtime.consoleAPICalled':
                a = m['params']; logs.append(f"[{a['type']}] " + ' '.join(str(x.get('value', x.get('description', ''))) for x in a['args']))
            elif m.get('method') == 'Runtime.exceptionThrown':
                d = m['params']['exceptionDetails']; logs.append('[EXC] ' + d.get('text', '') + ' ' + str(d.get('exception', {}).get('description', ''))[:400])
            elif m.get('method') == 'Log.entryAdded':
                e = m['params']['entry']; logs.append(f"[{e['level']}] {e.get('text','')[:300]} {e.get('url','')}")
            if until_id and m.get('id') == until_id: return m
    ws.settimeout(0.5)
    for m in ('Runtime.enable', 'Log.enable', 'Page.enable'): pump(send(m), time.time() + 5)
    send('Page.navigate', url=url)
    pump(None, time.time() + wait)
    if js:
        for part in js.split('|||'):
            r = pump(send('Runtime.evaluate', expression=part, returnByValue=True, awaitPromise=True), time.time() + 20)
            logs.append('[eval] ' + json.dumps(r.get('result', {}).get('result', {}).get('value') if r else None)[:2000])
            pump(None, time.time() + 4)
    r = pump(send('Page.captureScreenshot', format='jpeg', quality=80), time.time() + 40)
    if r and 'result' in r: open(out, 'wb').write(base64.b64decode(r['result']['data']))
    else: logs.append('[shot] screenshot non riuscito')
    open(out + '.log', 'w').write('\n'.join(logs)); print('\n'.join(logs[-80:]))
finally:
    p.terminate()
