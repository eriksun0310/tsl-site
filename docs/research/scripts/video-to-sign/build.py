#!/usr/bin/env python3
"""把 detect.mjs 的偵測結果（手＋臉）轉成網站用的手語動作 JSON。

用法：
  python3 -I build.py detect.json out.json --from 143 --to 151 \
      [--base src/content/signs/unit-02.json:duibuqi] [--id mytest] \
      [--cx 635 --cy 380 --sc 1060] [--yaw 1 --pitch 1 --roll 1]

座標：原點在兩肩中點，x 向畫面右、y 向上、z 朝鏡頭；長度單位 = 臂長/0.468。
改進（相對第一版實測）：
  1. 缺格 < 0.4 秒用前後格線性補；更久才回到 rest
  2. 位置、方向都做 3 點平滑，並剔除離群格（位置突跳 > 0.5 單位）
  3. 前後深度由手在畫面中的大小估（相機焦距約 1.1 倍影像寬），取中位數當基準
  4. 頭（左右轉、點頭、歪頭）與臉（眉、眼、嘴）通道一併輸出
限制：手臂比例是粗略校準（--sc）；深度是估計值，不是量測值。
"""
import json, math, sys, argparse, statistics

ap = argparse.ArgumentParser()
ap.add_argument('detect'); ap.add_argument('out')
ap.add_argument('--from', dest='t0', type=float, default=0)
ap.add_argument('--to', dest='t1', type=float, default=1e9)
ap.add_argument('--base', default='src/content/signs/unit-02.json:duibuqi', help='借用欄位（詞性、source 等）的既有詞：檔案:id')
ap.add_argument('--id', default='videotest'); ap.add_argument('--gloss', default='影片實測')
ap.add_argument('--cx', type=float, default=635); ap.add_argument('--cy', type=float, default=380)
ap.add_argument('--sc', type=float, default=1060, help='每單位像素數（臂長/0.468）')
ap.add_argument('--yaw', type=float, default=1); ap.add_argument('--pitch', type=float, default=1); ap.add_argument('--roll', type=float, default=1)
ap.add_argument('--manual', action='store_true', help='不用姿態自動校準，用 --cx/--cy/--sc')
ap.add_argument('--lag', type=float, default=0.2, help='偵測延遲補償（秒）')
a = ap.parse_args()

det = json.load(open(a.detect))
frames = [f for f in det if a.t0 <= f['t'] <= a.t1]
if not frames: sys.exit('指定區間沒有畫格')
W = frames[0].get('w', 1280); H = frames[0].get('h', 720)
# ---- 用姿態偵測自動校準：肩中點與每單位像素（肩寬約 0.29 單位）----
ps = [f['pose'] for f in frames if f.get('pose') and f['pose'][11][3] > 0.5 and f['pose'][12][3] > 0.5]
if ps and not a.manual:
    mx = statistics.median((p[11][0]+p[12][0])/2 for p in ps)*W
    my = statistics.median((p[11][1]+p[12][1])/2 for p in ps)*H
    sw = statistics.median(math.hypot((p[11][0]-p[12][0])*W, (p[11][1]-p[12][1])*H) for p in ps)
    a.cx, a.cy, a.sc = mx, my, sw/0.29
    print('姿態校準：肩中點 (%.0f, %.0f) 每單位 %.0f 像素' % (a.cx, a.cy, a.sc))
F_PX = 1.1 * W            # 相機焦距估計（像素）
M_PER_UNIT = 1.33         # 1 單位約 1.33 公尺

def sub(p, q): return [p[i]-q[i] for i in range(3)]
def nrm(v):
    l = math.sqrt(sum(c*c for c in v)) or 1; return [c/l for c in v]
def cross(p, q): return [p[1]*q[2]-p[2]*q[1], p[2]*q[0]-p[0]*q[2], p[0]*q[1]-p[1]*q[0]]
def dot(p, q): return sum(x*y for x, y in zip(p, q))
def ang(p, q): return math.degrees(math.acos(max(-1, min(1, dot(nrm(p), nrm(q))))))
def tour(p): return [p[0], -p[1], -p[2]]
def clamp(x, lo, hi): return max(lo, min(hi, x))

# ---- 配手 ----
rows = []; last = {'right': None, 'left': None}
for f in frames:
    hs = f.get('hands') or []; out = {'right': None, 'left': None}
    if len(hs) >= 2:
        hs = sorted(hs, key=lambda h: -h.get('score', 0))[:2]
        p, q = sorted(hs, key=lambda h: h['lm'][0][0]); out['right'] = p; out['left'] = q
    elif len(hs) == 1:
        h = hs[0]; x = h['lm'][0][0]; y = h['lm'][0][1]
        cand = [s for s in ('right', 'left') if last[s]]
        s = min(cand, key=lambda s: abs(last[s]['lm'][0][0]-x)+abs(last[s]['lm'][0][1]-y)) if cand else ('right' if x < 0.5 else 'left')
        out[s] = h
    for s in out:
        if out[s]: last[s] = out[s]
    rows.append((f['t']-a.t0, out))
dur = round(rows[-1][0]+0.4, 2)

# ---- 深度基準：手在畫面中的大小 ----
def depth_m(h):
    w = h['world']; im = h['lm']
    Lw = math.dist(w[0], w[9])
    Li = math.hypot((im[0][0]-im[9][0])*W, (im[0][1]-im[9][1])*H)
    if Li < 8: return None
    return F_PX * Lw / Li
dsamples = [d for _, o in rows for h in o.values() if h for d in [depth_m(h)] if d]
Z0 = statistics.median(dsamples) if dsamples else 1.5

def pose_of(h, side):
    w = [tour(p) for p in h['world']]; im = h['lm']
    fd = nrm(sub(w[9], w[0]))
    n = nrm(cross(sub(w[5], w[0]), sub(w[17], w[0]))); sg = 1 if side == 'right' else -1
    pn = [c*sg for c in n]
    pc = [sum(im[i][k] for i in (0, 5, 9, 13, 17))/5 for k in (0, 1)]
    d = depth_m(h) or Z0
    d = clamp(d, Z0*0.6, Z0*1.4)
    k = d/Z0                                   # 越近畫面越大，橫向換算要縮
    pos = [(pc[0]*W-a.cx)/a.sc*k, (a.cy-pc[1]*H)/a.sc*k, clamp(0.28+(Z0-d)/M_PER_UNIT, -0.1, 0.8)]
    def curl(i, j, p, q, mx): return clamp(ang(sub(w[j], w[i]), sub(w[q], w[p]))/mx, 0, 1)
    shape = {'thumb': curl(1, 2, 3, 4, 60), 'index': curl(5, 6, 7, 8, 170), 'middle': curl(9, 10, 11, 12, 170), 'ring': curl(13, 14, 15, 16, 170), 'pinky': curl(17, 18, 19, 20, 170)}
    return {'position': pos, 'fingerDir': fd, 'palmNormal': pn, 'shape': shape}

def lerp_pose(p, q, u):
    L = lambda x, y: [x[i]+(y[i]-x[i])*u for i in range(len(x))]
    return {'position': L(p['position'], q['position']), 'fingerDir': nrm(L(p['fingerDir'], q['fingerDir'])),
            'palmNormal': nrm(L(p['palmNormal'], q['palmNormal'])), 'shape': {k: p['shape'][k]+(q['shape'][k]-p['shape'][k])*u for k in p['shape']}}

def smooth(poses):
    out = []
    for i, p in enumerate(poses):
        nb = [x for x in poses[max(0, i-1):i+2] if x]
        if not p or len(nb) < 2: out.append(p); continue
        q = lerp_pose(nb[0], nb[-1], 0.5) if len(nb) == 3 else p
        out.append(lerp_pose(p, q, 0.5))
    return out

def reject(poses):
    ok = list(poses)
    for i in range(1, len(poses)-1):
        p, q, r = poses[i-1], poses[i], poses[i+1]
        if p and q and r:
            dpq = math.dist(p['position'], q['position']); dqr = math.dist(q['position'], r['position']); dpr = math.dist(p['position'], r['position'])
            if dpq > 0.5 and dqr > 0.5 and dpr < 0.3: ok[i] = None
    return ok

def r3(v): return [round(c, 3) for c in v]
def fmt(p): return {'position': r3(p['position']), 'fingerDir': r3(p['fingerDir']), 'palmNormal': r3(p['palmNormal']), 'shape': {k: round(v, 2) for k, v in p['shape'].items()}}

def keys(side):
    ts = [t for t, _ in rows]
    poses = [pose_of(o[side], side) if o[side] else None for _, o in rows]
    poses = smooth(reject(poses))
    # 補缺格：連續缺 < 0.4 秒線性補，否則回 rest
    out = [{'t': 0, 'pose': 'rest'}]; i = 0; n = len(rows); prev_vis = None
    step = (ts[1]-ts[0]) if n > 1 else 0.1
    while i < n:
        if poses[i]:
            if prev_vis is not None and ts[i]-ts[prev_vis] > 0.4:
                out.append({'t': round(ts[prev_vis]+a.lag+0.15, 3), 'pose': 'rest'}); out.append({'t': round(ts[i]+a.lag-0.15, 3), 'pose': 'rest'})
            elif prev_vis is not None and i-prev_vis > 1:
                for j in range(prev_vis+1, i):
                    out.append({'t': round(ts[j]+a.lag, 3), 'pose': fmt(lerp_pose(poses[prev_vis], poses[i], (j-prev_vis)/(i-prev_vis)))})
            elif prev_vis is None:
                pass
            out.append({'t': round(ts[i]+a.lag, 3), 'pose': fmt(poses[i])}); prev_vis = i
        i += 1
    if prev_vis is not None: out.append({'t': round(ts[prev_vis]+a.lag+0.15, 3), 'pose': 'rest'})
    out.append({'t': dur, 'pose': 'rest'})
    clean = []; lt = -1
    for k in out:
        if k['t'] > lt: clean.append(k); lt = k['t']
    return clean

# ---- 頭與臉 ----
def avg(b, *n): return sum(b[k] for k in n)/len(n)
def sm1(v): return [sum(v[max(0, i-1):i+2])/len(v[max(0, i-1):i+2]) for i in range(len(v))]
fr = [f for f in frames if f.get('face') or f.get('pose')]
head = []; face = []
def pose_h(f):
    """鼻子到肩中點的高度（以肩寬為單位）。低頭、鞠躬時會變小。"""
    q = f.get('pose')
    if not q or q[0][3] < 0.5: return None
    sw = math.hypot((q[11][0]-q[12][0])*W, (q[11][1]-q[12][1])*H) or 1
    return ((q[11][1]+q[12][1])/2-q[0][1])*H/sw
if len(fr) >= 3:
    hs = [pose_h(f) for f in fr]; hv = [h for h in hs if h is not None]
    h0 = max(sorted(hv)[-max(1, len(hv)//4):]) if hv else None       # 站直時的最大值當基準
    R = []; ly = lr = 0.0
    for f, h in zip(fr, hs):
        fc = f.get('face'); bs = fc['bs'] if fc else None
        if fc:
            m = fc['m']; ly = math.atan2(m[8], m[10]); lr = math.atan2(m[4], m[5]); lp = math.asin(clamp(m[9], -1, 1))
        else: lp = None
        if h is not None and h0:
            lp = math.acos(clamp(h/h0, 0, 1))                        # 低頭為正（播放器的 pitch 正值是往下）
        R.append((f['t']-a.t0+a.lag, ly, lp if lp is not None else 0.0, lr, bs))
    ys, ps_, rs = sm1([r[1] for r in R]), sm1([r[2] for r in R]), sm1([r[3] for r in R])
    n0 = min(6, len(R)); y0, r0 = sum(ys[:n0])/n0, sum(rs[:n0])/n0
    p0 = 0.0 if h0 else sum(ps_[:n0])/n0                             # 有姿態基準時，站直就是 0
    for (t, _, _, _, bs), y, p, r in zip(R, ys, ps_, rs):
        head.append({'t': round(t, 3), 'yaw': round(clamp((y-y0)*a.yaw, -1.2, 1.2), 3), 'pitch': round(clamp((p-p0)*a.pitch, -0.8, 0.8), 3), 'roll': round(clamp((r-r0)*a.roll, -0.6, 0.6), 3)})
        if bs is None: continue
        brows = clamp((avg(bs, 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight')-avg(bs, 'browDownLeft', 'browDownRight'))*1.6, -1, 1)
        eyes = clamp(avg(bs, 'eyeWideLeft', 'eyeWideRight')*2-avg(bs, 'eyeBlinkLeft', 'eyeBlinkRight')-avg(bs, 'eyeSquintLeft', 'eyeSquintRight')*0.8, -1, 1)
        cand = {'open': bs['jawOpen']*1.5, 'smile': avg(bs, 'mouthSmileLeft', 'mouthSmileRight')*1.8, 'corners-down': avg(bs, 'mouthFrownLeft', 'mouthFrownRight')*1.8,
                'pursed': bs['mouthPucker']*1.5, 'closed-tight': avg(bs, 'mouthPressLeft', 'mouthPressRight')*1.5, 'puffed': bs['cheekPuff']*2}
        mk, mv = max(cand.items(), key=lambda kv: kv[1])
        face.append({'t': round(t, 3), 'expression': 'neutral', 'weight': 1, 'channels': {'brows': round(brows, 2), 'eyes': round(eyes, 2), 'mouth': mk if mv > 0.35 else 'neutral'}})

bf, bid = a.base.split(':')
base = [x for x in json.load(open(bf)) if x['id'] == bid][0]
sign = dict(base); sign['id'] = a.id; sign['gloss'] = a.gloss
motion = {'timing': {'duration': dur, 'coreStart': 0.4, 'coreEnd': round(dur-0.4, 2)}, 'dominant': {'keys': keys('right')},
          'nonDominant': {'mode': 'track', 'track': {'keys': keys('left')}}, 'segments': [{'kind': 'stroke', 'start': 0.4, 'end': round(dur-0.4, 2)}]}
if head: motion['head'] = head
if face: motion['face'] = face
sign['motion'] = motion
json.dump(sign, open(a.out, 'w'), ensure_ascii=False)
print('右手', len(motion['dominant']['keys']), '左手', len(motion['nonDominant']['track']['keys']), '頭', len(head), '時長', dur, '深度基準 %.2f m' % Z0)
