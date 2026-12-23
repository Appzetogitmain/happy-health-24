"""Contact sheets of the preview pages. Usage: shots.py out name,name,... [w h]"""
import subprocess, sys, os, pathlib
R = pathlib.Path(__file__).parent
CH = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
jobs = []
for i, spec in enumerate(sys.argv[1:]):
    out, names, *wh = spec.split(':')
    w, h = (int(wh[0]), int(wh[1])) if wh else (390, 844)
    ns = names.split(',')
    page = R / 'prev' / f'_{out}.html'
    page.write_text('<body style="margin:0;background:#777;display:flex;gap:10px;padding:10px;width:max-content">' + ''.join(f'<iframe src="{n}.html?still" width="{w}" height="{h}" style="border:0;flex:none"></iframe>' for n in ns))
    W, H = len(ns) * (w + 10) + 10, h + 20
    jobs.append(subprocess.Popen([CH, '--headless=new', '--disable-gpu', '--no-first-run', f'--user-data-dir={R / ("prof" + str(i))}', '--hide-scrollbars', f'--window-size={W},{H}', '--virtual-time-budget=4000', f'--screenshot={R / (out + ".png")}', page.as_uri()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
for j in jobs:
    try: j.wait(45)
    except subprocess.TimeoutExpired: j.kill()
print([p.name for p in R.glob('*.png')])
