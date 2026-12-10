"""Fixed Y-up architectural set, exported with Blender 4.2 and local native PBR.

blender --background --python tools/render/export_building.py -- --output static/models
"""
import argparse
import gzip
import json
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_web import join
from pack_glb import pack
from bake_building import bake_lighting

ROOT = Path(__file__).resolve().parents[2]
RNG = random.Random(7016)
STONE_MESHES = {}


def material(name, color, roughness=.7, metal=0, texture=None, output=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes.get('Principled BSDF')
    values = [int(color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    shader.inputs['Base Color'].default_value = tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values) + (1,)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    if texture:
        for suffix, socket in (('color', 'Base Color'), ('normal', 'Normal'), ('roughness', 'Roughness')):
            path = output / f'{texture}_{suffix}.jpg'
            if not path.exists():
                continue
            node = nodes.new('ShaderNodeTexImage')
            node.image = bpy.data.images.load(str(path), check_existing=True)
            if suffix != 'color':
                node.image.colorspace_settings.name = 'Non-Color'
            if suffix == 'normal':
                normal = nodes.new('ShaderNodeNormalMap')
                normal.inputs['Strength'].default_value = .8
                links.new(node.outputs['Color'], normal.inputs['Color'])
                links.new(normal.outputs['Normal'], shader.inputs[socket])
            else:
                links.new(node.outputs['Color'], shader.inputs[socket])
    return mat


def box(name, center, size, mat, bevel=.012):
    x, y, z = center
    dx, dy, dz = size
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -z, y))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (dx, dz, dy)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        modifier = obj.modifiers.new('Construction edge radii', 'BEVEL')
        modifier.width, modifier.segments = bevel, 1
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        normal = obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
        bpy.ops.object.modifier_apply(modifier=normal.name)
    return obj


def beam(name, start, end, width, mat):
    mid = tuple((a + b) / 2 for a, b in zip(start, end))
    direction = Vector((end[0] - start[0], start[2] - end[2], end[1] - start[1]))
    obj = box(name, mid, (width, direction.length, width), mat, .004)
    obj.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
    return obj


def paver(center, mat):
    if mat.name not in STONE_MESHES:
        obj = box('Driveway stone', center, (.292, .055, .192), mat, .004)
        STONE_MESHES[mat.name] = obj.data
        return
    obj = bpy.data.objects.new('Driveway stone', STONE_MESHES[mat.name])
    bpy.context.collection.objects.link(obj)
    obj.location = (center[0], -center[2], center[1])


def roof(name, xmin, xmax, front, back, eave, rise, mat, trim):
    middle = (xmin + xmax) / 2
    for a, b in ((xmin, middle), (middle, xmax)):
        start = (a, eave if a == xmin else eave + rise, front)
        end = (b, eave if b == xmax else eave + rise, front)
        mid = ((a + b) / 2, (start[1] + end[1]) / 2, (front + back) / 2)
        obj = box(name, mid, (math.hypot(b - a, end[1] - start[1]), .14, front - back), mat)
        obj.rotation_euler.y = -math.atan2(end[1] - start[1], b - a)
        for z in (front, back):
            beam('Roof fascia', (start[0], start[1] - .06, z), (end[0], end[1] - .06, z), .19, trim)
        for z in range(math.ceil(back * 2), math.floor(front * 2) + 1):
            beam('Standing roof seam', (start[0], start[1] + .08, z / 2), (end[0], end[1] + .08, z / 2), .018, mat)
    for x in (xmin, xmax):
        box('Rain gutter', (x, eave - .06, (front + back) / 2), (.16, .15, front - back), trim)


def gable(name, halfwidth, base, eave, rise, front, back, mat, x=0):
    outline = [(-halfwidth, base), (halfwidth, base), (halfwidth, eave), (0, eave + rise), (-halfwidth, eave)]
    vertices = [(xx + x, -z, y) for z in (front, back) for xx, y in outline]
    faces = [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5) for i in range(5)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)


def window(x, y, z, w, h, mats):
    box('Deep window reveal', (x, y, z), (w + .16, h + .16, .18), mats['roof'])
    box('Reflective insulated glazing', (x, y, z + .105), (w, h, .025), mats['glass'], .002)
    for xx in (x - w / 2, x, x + w / 2):
        box('Window mullion', (xx, y, z + .13), (.045, h + .06, .045), mats['metal'], .003)
    box('Limestone sill', (x, y - h / 2 - .07, z + .15), (w + .25, .09, .33), mats['stone'])


def build(output, evidence=None):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    mats = {
        'plaster': material('FacadePlaster', 'DDD9CF', texture='plastered_wall_04', output=output),
        'inside': material('Interior mineral render', '92928A', .94),
        'floor': material('Garage concrete', 'AAAAA2', texture='concrete_floor_worn_001', output=output),
        'roof': material('Standing seam charcoal', '343B3E', .46, .35),
        'metal': material('Brushed zinc hardware', 'A7ADAE', .32, .8),
        'stone': material('Limestone plinth', 'A3A096', .89),
        'glass': material('Smoke glazing', '465C63', .12, .55),
        'wood': material('Thermowood', '75513A', .6),
        'hedge': material('Evergreen hedge', '405135', .95),
        'lawn': material('Meadow lawn', '626C47', 1),
        'dark': material('Shelf charcoal', '272C2B', .65),
        'lamp': material('Warm opal luminaire', 'FFF0D3', .3),
    }
    lamp = mats['lamp'].node_tree.nodes.get('Principled BSDF')
    lamp.inputs['Emission Color'].default_value = (1, .72, .36, 1)
    lamp.inputs['Emission Strength'].default_value = 2
    # Maximum clear hole is 6240 x 3660; runtime infill shares FacadePlaster UVs.
    for side in (-1, 1):
        box('Facade side pier', (side * 4.01, 2.075, -.17), (1.78, 4.15, .34), mats['plaster'], 0)
        box('Limestone pier plinth', (side * 4.01, .14, .02), (1.8, .28, .12), mats['stone'])
        box('Garage side wall', (side * 4.75, 2.075, -4), (.3, 4.15, 8), mats['plaster'])
        box('Interior side render', (side * 4.58, 2, -4), (.035, 4, 7.7), mats['inside'], 0)
        box('Downpipe', (side * 4.82, 2.05, .055), (.09, 4.1, .09), mats['roof'])
    box('Facade lintel', (0, 3.905, -.17), (6.24, .49, .34), mats['plaster'], 0)
    box('Garage back wall', (0, 2.075, -7.85), (9.5, 4.15, .3), mats['inside'])
    box('Concrete floor', (0, -.1, -3.95), (9.8, .2, 8.1), mats['floor'])
    box('Interior ceiling', (0, 4.23, -3.9), (9.8, .16, 7.8), mats['inside'])
    box('Roof edge band', (0, 4.18, -3.85), (10.05, .22, 8.35), mats['roof'])
    roof('Garage zinc roof', -5.12, 5.12, .4, -8.3, 4.35, .75, mats['roof'], mats['roof'])
    gable('Garage closed gable', 4.9, 4.15, 4.382, .718, 0, -.34, mats['plaster'])
    # Attached, taller dwelling recedes behind the garage rather than being scaled.
    box('Attached house', (2.5, 5.3, -6.35), (4.6, 2.3, 3.3), mats['plaster'])
    roof('House roof', -.05, 5.05, -4.5, -8.2, 6.5, 1.2, mats['roof'], mats['roof'])
    gable('House closed gable', 2.3, 6.45, 6.618, 1.082, -4.7, -5.05, mats['plaster'], 2.5)
    window(2.5, 5.75, -4.67, 2.3, .9, mats)
    window(-4.01, 2.1, .035, 1.12, 1.65, mats)
    for i in range(16):
        box('Oak entrance cladding', (3.36 + i * .085, 1.5, .025), (.07, 3, .07), mats['wood'], .003)
    box('Side entrance frame', (4.03, 1.2, .1), (.98, 2.4, .13), mats['roof'])
    box('Side entrance leaf', (4.03, 1.18, .18), (.84, 2.24, .055), mats['wood'], .007)
    box('Entrance pull', (3.75, 1.15, .25), (.025, .35, .04), mats['metal'])
    box('Entrance step', (4.04, .045, .47), (1.38, .09, .75), mats['stone'])
    for x in (-3.26, 3.26):
        box('Wall sconce housing', (x, 2.65, .13), (.12, .34, .18), mats['roof'])
        box('Wall sconce diffuser', (x, 2.62, .225), (.085, .2, .015), mats['lamp'], .003)
    for z in (-2.2, -5):
        box('Interior ceiling luminaire', (0, 4.1, z), (1.15, .05, .16), mats['lamp'])
    # A visibly inhabited room: open shelving, crates, tyres, worktop and tools.
    for x in (-3, 2.7):
        shelf_height = 2.5 if x < 0 else 2.05
        for xx in (x - .8, x + .8):
            box('Shelf upright', (xx, shelf_height / 2, -7.3), (.045, shelf_height, .055), mats['metal'], .003)
        for y in ((.25, .9, 1.55, 2.2) if x < 0 else (.2, 1, 1.8)):
            box('Storage shelf', (x, y, -7.32), (1.75, .045, .66), mats['wood'] if x < 0 else mats['metal'])
            for k in range(RNG.randint(1, 3)):
                box('Storage box', (x + (k - 1) * .51, y + .12 + .07 * (k % 2), -7.29), (.32 + RNG.random() * .12, .22 + .14 * (k % 2), .38), mats['stone'] if k % 2 else mats['dark'])
        box('Pegboard', (x, 2.9, -7.66), (1.65, .8, .04), mats['wood'])
        for k in range(6):
            beam('Hanging workshop tool', (x - .6 + k * .24, 2.65, -7.61), (x - .6 + k * .24, 3.05, -7.61), .035, mats['metal'])
    box('Workbench', (3.7, .96, -4.9), (1.45, .1, 2.3), mats['wood'])
    cabinet = material('Workshop enamel sage', '526363', .42, .25)
    box('Workshop cabinet carcass', (-.1, 1.05, -7.35), (1.45, 2.1, .63), mats['dark'])
    for x in (-.45, .25):
        box('Workshop cabinet door', (x, 1.08, -7.015), (.68, 2, .035), cabinet)
        box('Cabinet pull', (x + .22, 1.08, -6.98), (.025, .2, .035), mats['metal'])
    for y in (.25, .48, .71):
        box('Workbench drawer', (3.62, y, -3.76), (1.12, .2, .045), cabinet)
        box('Drawer pull', (3.62, y, -3.72), (.28, .022, .025), mats['metal'])
    box('Bench vice base', (3.35, 1.07, -4.02), (.22, .12, .2), mats['dark'])
    box('Bench vice jaws', (3.35, 1.18, -4.02), (.3, .1, .13), mats['metal'])
    for x in (3.1, 4.3):
        for z in (-4, -5.8):
            box('Workbench leg', (x, .45, z), (.07, .9, .07), mats['metal'])
    tyre = material('Tyre rubber', '202322', .94)
    for z in (-3.6, -4.75):
        for radius, thickness, mat in ((.35, .025, tyre), (.32, .009, mats['metal'])):
            bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thickness,
                major_segments=40, minor_segments=8, location=(-4.16, -z, .4), rotation=(0, math.pi / 2, 0))
            bpy.context.object.name = 'Bicycle wheel'
            bpy.context.object.data.materials.append(mat)
        for k in range(12):
            angle = k * math.pi / 6
            beam('Bicycle spoke', (-4.16, .4, z), (-4.16, .4 + .31 * math.sin(angle), z + .31 * math.cos(angle)), .006, mats['metal'])
    frame_points = [(-4.16, .4, -4.75), (-4.16, .43, -4.16), (-4.16, 1.02, -4.43),
                    (-4.16, .98, -3.7), (-4.16, .4, -3.6)]
    for a, b in ((0, 1), (0, 2), (1, 2), (1, 3), (2, 3), (3, 4)):
        beam('Bicycle frame tube', frame_points[a], frame_points[b], .026, mats['roof'])
    box('Bicycle saddle', (-4.16, 1.08, -4.43), (.13, .035, .23), tyre)
    beam('Bicycle handlebar', (-4.36, 1.11, -3.65), (-3.96, 1.11, -3.65), .024, mats['metal'])
    # Concrete driveway with real joints and restrained batch variation.
    pavers = [material(f'Driveway batch {i}', c, .92, texture='concrete_floor_worn_001', output=output)
              for i, c in enumerate(('92938B', '999A92', 'A0A198', '95968F'))]
    box('Driveway joint bed', (0, -.08, 6), (10, .12, 12.2), mats['dark'], 0)
    for row in range(60):
        for col in range(34):
            x = -4.9 + col * .3 + (row % 2) * .15
            if x > 4.9:
                continue
            paver((x, -.018 + RNG.uniform(-.001, .001), .12 + row * .2), RNG.choice(pavers))
    for side in (-1, 1):
        box('Lawn', (side * 8, -.06, 2), (5.8, .13, 18), mats['lawn'], .04)
        box('Driveway kerb', (side * 5.06, .015, 6), (.13, .15, 12), mats['stone'])
        box('Boundary fence', (side * 8.8, 1, -2.2), (.15, 2, 13), mats['wood'])
        for batch, color in enumerate(('35452B', '465A33', '52673B')):
            leaf_mat = material(f'Evergreen hedge {batch}', color, .78)
            vertices, faces = [], []
            for j in range(1200):
                center = Vector((side * 6.15 + RNG.uniform(-.48, .48), RNG.uniform(-5, 6), RNG.uniform(.2, 1.5)))
                axis = Vector((RNG.uniform(-1, 1), RNG.uniform(-1, 1), RNG.uniform(-.8, .8))).normalized()
                cross = axis.cross(Vector((0, 0, 1))).normalized()
                length, width = RNG.uniform(.05, .095), RNG.uniform(.018, .032)
                i = len(vertices)
                vertices.extend((center-axis*length, center+cross*width, center+axis*length,
                                 center-cross*width, center+Vector((0, 0, .012))))
                faces.extend((i+a, i+b, i+4) for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)))
            mesh = bpy.data.meshes.new('Laurel leaves')
            mesh.from_pydata(vertices, [], faces)
            obj = bpy.data.objects.new('Individual evergreen hedge leaves', mesh)
            bpy.context.collection.objects.link(obj)
            obj.data.materials.append(leaf_mat)
        vertices, faces = [], []
        for _ in range(1800):
            x, z = side * RNG.uniform(5.3, 9.8), RNG.uniform(-6, 10)
            h, w = RNG.uniform(.045, .13), .017
            i = len(vertices)
            vertices.extend(((x-w, -z, .008), (x+w, -z, .008), (x + RNG.uniform(-.04, .04), -z + .02, h)))
            faces.append((i, i+1, i+2))
        mesh = bpy.data.meshes.new('Grass blades')
        mesh.from_pydata(vertices, [], faces)
        obj = bpy.data.objects.new('Meadow grass tufts', mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mats['lawn'])
    box('Rear garden fence', (0, 1, -9), (18, 2, .1), mats['wood'])
    # Join by material to keep native export draw calls modest.
    objects = list(bpy.context.scene.objects)
    groups = {}
    for obj in objects:
        inside = obj.name.startswith(('Interior', 'Garage back', 'Concrete floor', 'Shelf', 'Storage', 'Pegboard', 'Hanging', 'Workbench', 'Workshop', 'Cabinet', 'Drawer', 'Bench vice', 'Bicycle'))
        groups.setdefault((obj.data.materials[0].name, inside), []).append(obj)
    for (name, inside), group in groups.items():
        obj = join(group, 'Building_' + name + ('_Interior' if inside and (name, False) in groups else ''))
        obj['lightingZone'] = 'interior' if inside else 'exterior'
        if inside:
            mat = obj.data.materials[0].copy()
            mat.name = name + '_Indoor'
            obj.data.materials[0] = mat
        if 'hedge' in name or 'Meadow' in name:
            for layer in list(obj.data.uv_layers):
                obj.data.uv_layers.remove(layer)
            continue
        uv = obj.data.uv_layers.active or obj.data.uv_layers.new(name='WorldMetres')
        uv.name = 'WorldMetres'
        for face in obj.data.polygons:
            axis = max(range(3), key=lambda i: abs(face.normal[i]))
            axes = ((1, 2), (0, 2), (0, 1))[axis]
            for index in face.loop_indices:
                co = obj.data.vertices[obj.data.loops[index].vertex_index].co
                uv.data[index].uv = (co[axes[0]], co[axes[1]])
    bake_lighting(output, evidence)
    export_building(output)


def export_building(output):
    bpy.context.scene['fixedBuilding'] = True
    bpy.context.scene['openingMaximum'] = [6.24, 3.66]
    bpy.context.scene['ceilingHeight'] = 4.15
    target = output / 'garage_building.gltf'
    bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLTF_SEPARATE', export_yup=True,
        export_animations=False, export_cameras=False, export_lights=False, export_extras=True,
        export_materials='EXPORT', export_image_format='AUTO', export_keep_originals=True,
        use_selection=True)
    doc = json.loads(target.read_text())
    binary_path = output / doc['buffers'][0]['uri']
    data = pack(doc, binary_path.read_bytes())
    (output / 'garage_building.glb').write_bytes(data)
    target.unlink()
    binary_path.unlink()
    meta = {'blender': bpy.app.version_string, 'fixed_building': True, 'opening_maximum': [6.24, 3.66],
            'ceiling_height': 4.15, 'glb_bytes': len(data), 'glb_gzip_bytes': len(gzip.compress(data, mtime=0)),
            'textures': [image['uri'] for image in doc.get('images', [])],
            'lighting': {'engine': 'Cycles', 'samples': 32, 'uv_channel': 1,
                'sun_direction': [-7, 5.5, 5], 'sun_energy': 3, 'environment_intensity': .35,
                'lightmaps': [f'garage_{zone}_{kind}.jpg' for zone in ('exterior', 'interior', 'infill') for kind in ('irradiance', 'ao')]}}
    (output / 'garage_building.json').write_text(json.dumps(meta, indent=2) + '\n')
    print(json.dumps(meta))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'static/models')
    parser.add_argument('--evidence', type=Path)
    parser.add_argument('--resume', type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if args.resume:
        bpy.ops.wm.open_mainfile(filepath=str(args.resume))
        bake_lighting(args.output.resolve(), args.evidence)
        export_building(args.output.resolve())
    else:
        build(args.output.resolve(), args.evidence)
