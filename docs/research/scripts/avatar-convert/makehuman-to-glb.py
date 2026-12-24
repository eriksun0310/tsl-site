"""
用 MPFB（Blender 外掛，MakeHuman 的 Blender 版）產生東亞男性角色，改成播放器要的骨頭與表情名稱，輸出 GLB。
執行：
  /Applications/Blender.app/Contents/MacOS/Blender -b --python makehuman-to-glb.py -- <輸出.glb> [名字=asian_male_01]
前置：Blender 4.2+、已安裝 MPFB 外掛（extensions.blender.org 的 mpfb）與 makehuman_system_assets（CC0）。
輸出的模型是 CC0（MakeHuman 社群宣告：輸出模型不受外掛 AGPL/GPL 影響）。
骨架：MPFB「default_no_toes」（有手指、眼睛、臉部骨頭），重新命名成播放器用的 Rocketbox 風格 Bip01_*。
表情：MPFB 的 ARKit 52 個臉部形狀（faceunits01），改名成播放器用的大寫開頭（EyeBlinkLeft 等）。
"""
import os
import sys

import bpy

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/model.glb'
TEX_SIZE = int(os.environ.get('TEX_SIZE', '2048'))
HAIR = os.environ.get('HAIR', 'short02')
CLOTHES = os.environ.get('CLOTHES', 'male_casualsuit01')
EYE_COLOR = os.environ.get('EYE_COLOR', 'brown')
SKIN = os.environ.get('SKIN', 'young_asian_male')

from bl_ext.user_default.mpfb.services import HumanService, LocationService, FaceService, ExportService, TargetService  # noqa: E402

DATA = LocationService.get_user_data('')


def asset(sub, name, ext='mhclo'):
    return os.path.join(DATA, sub, name, f'{name}.{ext}')


# ---------- 1. 基本人形：男性、成年、東亞 ----------
macro = {
    'gender': 1.0, 'age': 0.5, 'muscle': 0.5, 'weight': 0.45, 'proportions': 0.5, 'height': 0.5,
    'cupsize': 0.5, 'firmness': 0.5,
    'race': {'asian': 1.0, 'caucasian': 0.0, 'african': 0.0},
}
base = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
base.name = 'Human'

# ---------- 2. 皮膚、骨架 ----------
HumanService.set_character_skin(asset('skins', SKIN, 'mhmat'), base, skin_type='MAKESKIN')
rig = HumanService.add_builtin_rig(base, 'default_no_toes', import_weights=True)

# ---------- 3. 眼睛、眉毛、睫毛、牙齒、舌頭、頭髮（骨架權重從基本網格內插） ----------
for sub, name, atype in [
    ('eyes', 'low-poly', 'Eyes'), ('eyebrows', 'eyebrow001', 'Eyebrows'), ('eyelashes', 'eyelashes01', 'Eyelashes'),
    ('teeth', 'teeth_base', 'Teeth'), ('tongue', 'tongue01', 'Tongue'), ('hair', HAIR, 'Hair'), ('clothes', CLOTHES, 'Clothes'),
]:
    if not os.path.isfile(asset(sub, name)):
        print('SKIP', sub, name)
        continue
    objs_before = set(bpy.data.objects)
    HumanService.add_mhclo_asset(asset(sub, name), base, asset_type=atype, subdiv_levels=0, material_type='MAKESKIN')
    if atype == 'Eyes':
        # 眼睛網格沒有自帶材質：用 MakeHuman 的虹膜貼圖（brown_eye.png）建一個簡單材質
        eye_obj = [o for o in bpy.data.objects if o not in objs_before and o.type == 'MESH'][0]
        mat = bpy.data.materials.new('Eyes')
        mat.use_nodes = True
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(os.path.join(DATA, 'eyes', 'materials', f'{EYE_COLOR}_eye.png'))
        bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        mat.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = 0.2
        eye_obj.data.materials.clear()
        eye_obj.data.materials.append(mat)

# ---------- 4. 臉部形狀（ARKit 52 個）：先載到基本網格，再內插給眼睛、睫毛等 ----------
FaceService.load_targets(base, load_microsoft_visemes=False, load_meta_visemes=False, load_arkit_faceunits=True)
FaceService.interpolate_targets(base)

# ---------- 5. 烘焙：套用遮罩（去掉輔助網格），把體型（macro）形狀合進基準形狀 ----------
import mathutils  # noqa: E402

ExportService.bake_modifiers_remove_helpers(base, bake_masks=True, bake_subdiv=False, remove_helpers=True, also_proxy=False)
for vg in [v for v in base.vertex_groups if v.name in ('HelperGeometry', 'JointCubes', 'Left', 'Mid', 'Right') or v.name.startswith(('helper-', 'joint-'))]:
    base.vertex_groups.remove(vg)

sk = base.data.shape_keys
blocks = sk.key_blocks
macro_keys = [k for k in blocks if k.name.startswith('$md')]
if macro_keys:
    mix = base.shape_key_add(name='__mix', from_mix=True)
    n = len(blocks['Basis'].data)
    basis_co = [v.co.copy() for v in blocks['Basis'].data]
    delta = [mix.data[i].co - basis_co[i] for i in range(n)]
    for k in blocks:
        if k.name in ('__mix',) or k.name.startswith('$md'):
            continue
        for i in range(n):
            k.data[i].co = k.data[i].co + delta[i]  # 基準形狀和各表情一起平移，表情位移量不變
    base.shape_key_remove(mix)
    for k in [k for k in blocks if k.name.startswith('$md')]:
        base.shape_key_remove(k)
bpy.context.view_layer.update()

# ---------- 6. 骨頭改名（Rocketbox 風格 Bip01_*），頂點群組會跟著改 ----------
BONE_MAP = {'spine05': 'Bip01_Pelvis', 'spine03': 'Bip01_Spine', 'spine01': 'Bip01_Spine1', 'neck01': 'Bip01_Neck', 'head': 'Bip01_Head',
            'eye.L': 'Bip01_LEye', 'eye.R': 'Bip01_REye'}
for side, sd in (('L', 'L'), ('R', 'R')):
    BONE_MAP[f'upperarm01.{side}'] = f'Bip01_{sd}_UpperArm'
    BONE_MAP[f'lowerarm01.{side}'] = f'Bip01_{sd}_Forearm'
    BONE_MAP[f'wrist.{side}'] = f'Bip01_{sd}_Hand'
    for fi in range(5):  # finger1 = 拇指 ... finger5 = 小指
        for seg, suf in enumerate(['', '1', '2']):
            BONE_MAP[f'finger{fi + 1}-{seg + 1}.{side}'] = f'Bip01_{sd}_Finger{fi}{suf}'
bpy.context.view_layer.objects.active = rig
for old, new in BONE_MAP.items():
    b = rig.data.bones.get(old)
    if b is None:
        raise RuntimeError('找不到骨頭 ' + old)
    b.name = new

# ---------- 7. 表情形狀改名：eyeBlinkLeft -> EyeBlinkLeft（播放器用大寫開頭） ----------
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.shape_keys:
        for k in o.data.shape_keys.key_blocks:
            if k.name != 'Basis' and k.name[0].islower():
                k.name = k.name[0].upper() + k.name[1:]

# ---------- 8. 貼圖縮到 TEX_SIZE，清掉測試用物件，輸出 ----------
for img in bpy.data.images:
    if img.size[0] > TEX_SIZE:
        img.scale(TEX_SIZE, int(img.size[1] * TEX_SIZE / img.size[0]))
for o in [o for o in bpy.data.objects if o.name in ('Camera', 'Cube', 'Light')]:
    bpy.data.objects.remove(o)

if os.environ.get('SAVE_BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=False, export_morph=True,
                          export_skins=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=90,
                          export_yup=True)
print('EXPORTED', OUT)
