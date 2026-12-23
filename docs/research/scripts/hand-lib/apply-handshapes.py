"""把「辭典手形代碼只有一種」的詞，慣用手非 via 姿勢的手指彎曲度改成手形庫（handshapes.json）的標準值。
手形庫是照辭典手形圖逐個定義的；辭典代碼只用來「選用哪個庫手形」，不是把影片轉成座標。
用法：python3 apply-handshapes.py [--dry]；會列出每個詞改前和庫的最大差距。
"""
import json,glob,sys
DRY='--dry' in sys.argv
SKIP={'wo','ni','ta'}  # 這三個要和原型畫面基準一致，不動
lib=json.load(open('docs/research/scripts/hand-lib/handshapes.json'))
codes=json.load(open('docs/research/scripts/hand-lib/dict-codes.json'))
F=['thumb','index','middle','ring','pinky']
def cur(s,k):
    v=s.get(k,0); return sum(v)/len(v) if isinstance(v,list) else v
changed=0;words=0;log=[]
for f in sorted(glob.glob('src/content/signs/unit-*.json')):
    if int(f.split('unit-')[1][:-5])>=800 or f.split('unit-')[1][:-5] in ('50','53'): continue
    d=json.load(open(f)); dirty=False
    for x in d:
        c=codes.get(x['id']); m=x.get('motion')
        if not c or not m or x['id'] in SKIP or len(set(c))!=1: continue
        h=lib[c[0]]; new={k:h[k] for k in F}; new['spread']=h['spread']
        worst=0; touched=False
        for k in m['dominant']['keys']:
            if k['pose']=='rest' or k.get('via'): continue
            s=k['pose']['shape']
            worst=max(worst,max(abs(cur(s,a)-new[a]) for a in F))
            if any(abs(cur(s,a)-new[a])>0.05 for a in F) or s.get('spread')!=new['spread']:
                k['pose']['shape']=dict(new); touched=True
        if touched: dirty=True; words+=1; log.append((round(worst,2),x['gloss'],c[0]))
    if dirty and not DRY:
        json.dump(d,open(f,'w'),ensure_ascii=False,indent=2); open(f,'a').write('\n')
print('改了',words,'個詞',('（乾跑，沒寫檔）' if DRY else ''))
log.sort(reverse=True); print(log[:10])
