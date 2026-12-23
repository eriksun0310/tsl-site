"""把 compare.mjs 截的圖拼成一張對照圖：每格左＝辭典影片、右＝我們的 3D（對方視角）。
用法：python3 sheet.py <資料夾> <詞 id> [每列格數=2] → 寫出 <資料夾>/<詞 id>-sheet.png"""
import sys, glob
from PIL import Image
d, wid = sys.argv[1], sys.argv[2]
per = int(sys.argv[3]) if len(sys.argv) > 3 else 2
n = len(glob.glob(f'{d}/{wid}-dict*.png'))
H = 300
cells = []
for k in range(n):
    a = Image.open(f'{d}/{wid}-dict{k}.png').convert('RGB')
    b = Image.open(f'{d}/{wid}-ours{k}.png').convert('RGB')
    a = a.crop((0, 0, a.size[0], int(a.size[1] * 0.88)))  # 去掉影片控制列
    b = b.crop((60, 0, b.size[0] - 60, b.size[1]))
    a = a.resize((int(a.size[0] * H / a.size[1]), H)); b = b.resize((int(b.size[0] * H / b.size[1]), H))
    c = Image.new('RGB', (a.size[0] + b.size[0] + 6, H), 'white'); c.paste(a, (0, 0)); c.paste(b, (a.size[0] + 6, 0)); cells.append(c)
w = max(c.size[0] for c in cells)
rows = (n + per - 1) // per
sheet = Image.new('RGB', (w * per + 10 * (per - 1), (H + 6) * rows), 'white')
for k, c in enumerate(cells): sheet.paste(c, ((k % per) * (w + 10), (k // per) * (H + 6)))
sheet.save(f'{d}/{wid}-sheet.png'); print(f'{d}/{wid}-sheet.png', sheet.size)
