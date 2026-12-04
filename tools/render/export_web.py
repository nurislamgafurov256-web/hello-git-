"""Export metre-scale approved scenes as native PBR glTF, without lighting bakes."""
import argparse
import gzip
import json
import math
import random
import sys
import time
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_still as still
from render_loop import rig
from loop_timeline import OPEN_STEPS
from pack_glb import pack


def select(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def join(objects, name):
    select(objects)
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.name = name
    return obj


def project_uv(obj):
    uv = obj.data.uv_layers.active or obj.data.uv_layers.new(name='WorldMetres')
    obj.data.update()
    for face in obj.data.polygons:
        if obj.data.materials[face.material_index].name.startswith('ContactOcclusion'):
            continue
        axis = max(range(3), key=lambda index: abs(face.normal[index]))
        axes = ((1, 2), (0, 2), (0, 1))[axis]
        for index in face.loop_indices:
            co = obj.data.vertices[obj.data.loops[index].vertex_index].co
            uv.data[index].uv = (co[axes[0]] / 16, co[axes[1]] / 16)


def resized(source, target, data=False):
    image = bpy.data.images.load(str(source), check_existing=False)
    image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    factor = min(1, 512 / max(image.size))
    image.scale(round(image.size[0] * factor), round(image.size[1] * factor))
    pixels = list(image.pixels)
    if not data:
        average = sum(pixels[0::4] + pixels[1::4] + pixels[2::4]) / (len(pixels) / 4 * 3)
        for index in range(0, len(pixels), 4):
            value = sum(pixels[index:index + 3]) / 3
            neutral = max(.65, min(1, .94 + (value - average) * .18))
            pixels[index:index + 3] = [neutral] * 3
    else:
        for index in range(0, len(pixels), 4):
            for channel in range(3):
                pixels[index + channel] = .75 + pixels[index + channel] * .2
    image.pixels = pixels
    image.file_format, image.filepath_raw = 'JPEG', str(target)
    image.save()
    return image


def normal_from_height(source, target):
    image = bpy.data.images.load(str(source), check_existing=False)
    image.colorspace_settings.name = 'Non-Color'
    image.scale(512, 512)
    values = list(image.pixels)
    result = []
    for y in range(512):
        for x in range(512):
            dx = (values[(y * 512 + (x + 1) % 512) * 4] - values[(y * 512 + (x - 1) % 512) * 4]) * 2
            dy = (values[(((y + 1) % 512) * 512 + x) * 4] - values[(((y - 1) % 512) * 512 + x) * 4]) * 2
            length = math.sqrt(dx * dx + dy * dy + 1)
            result.extend((.5 - dx / length / 2, .5 - dy / length / 2, .5 + .5 / length, 1))
    normal = bpy.data.images.new(target.stem, width=512, height=512)
    normal.colorspace_settings.name = 'Non-Color'
    normal.pixels = result
    normal.file_format, normal.filepath_raw = 'JPEG', str(target)
    normal.save()
    return normal


def powder_maps(output):
    rng = random.Random(7016)
    result = []
    for name in ('powder_normal', 'powder_roughness'):
        image = bpy.data.images.new(name, width=64, height=64)
        image.colorspace_settings.name = 'Non-Color'
        pixels = []
        for _ in range(64 * 64):
            if name.endswith('normal'):
                pixels.extend((.5 + rng.uniform(-.035, .035), .5 + rng.uniform(-.035, .035), 1, 1))
            else:
                value = rng.uniform(.39, .47)
                pixels.extend((value, value, value, 1))
        image.pixels = pixels
        image.file_format, image.filepath_raw = 'JPEG', str(output / (name + '.jpg'))
        image.save()
        result.append(image)
    return result


def native_materials(objects, assets, output):
    surfaces = {}
    for name in ('plastered_wall_04', 'concrete_floor_worn_001', 'wood_table_001'):
        surfaces[name] = (
            resized(assets / f'{name}_diff_2k.jpg', output / f'{name}_color.jpg'),
            resized(assets / f'{name}_rough_2k.jpg', output / f'{name}_roughness.jpg', True),
            normal_from_height(assets / f'{name}_disp_2k.jpg', output / f'{name}_normal.jpg'),
        )
    powder_normal, powder_roughness = powder_maps(output)
    materials = {slot.material for obj in objects for slot in obj.material_slots if slot.material}
    for mat in materials:
        if mat.name.startswith('ContactOcclusion'):
            continue
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        old = nodes.get('Principled BSDF')
        color = tuple(old.inputs['Base Color'].default_value)
        roughness = old.inputs['Roughness'].default_value
        metallic = old.inputs['Metallic'].default_value
        coat = mat.name.startswith('RAL 7016')
        nodes.clear()
        shader, end = nodes.new('ShaderNodeBsdfPrincipled'), nodes.new('ShaderNodeOutputMaterial')
        links.new(shader.outputs['BSDF'], end.inputs['Surface'])
        shader.inputs['Base Color'].default_value = color
        shader.inputs['Roughness'].default_value = roughness
        shader.inputs['Metallic'].default_value = metallic
        family = ('plastered_wall_04' if mat.name.startswith('Warm mineral plaster') else
                  'concrete_floor_worn_001' if mat.name.startswith('Concrete paver') else
                  'wood_table_001' if mat.name.startswith('Weathered thermowood') else None)
        images = surfaces.get(family)
        if not images and not coat:
            continue
        coord = nodes.new('ShaderNodeTexCoord')
        mapping = nodes.new('ShaderNodeMapping')
        mapping.inputs['Scale'].default_value = (512, 512, 1) if coat else (16, 16, 1)
        links.new(coord.outputs['UV'], mapping.inputs['Vector'])
        def texture(image):
            tex = nodes.new('ShaderNodeTexImage')
            tex.image = image
            links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
            return tex.outputs['Color']
        normal = nodes.new('ShaderNodeNormalMap')
        normal.inputs['Strength'].default_value = .35 if coat else .15
        links.new(texture(powder_normal if coat else images[2]), normal.inputs['Color'])
        links.new(normal.outputs['Normal'], shader.inputs['Normal'])
        rough = texture(powder_roughness if coat else images[1])
        separate = nodes.new('ShaderNodeSeparateColor')
        links.new(rough, separate.inputs['Color'])
        links.new(separate.outputs['Green'], shader.inputs['Roughness'])
        if images and family != 'wood_table_001':
            links.new(texture(images[0]), shader.inputs['Base Color'])
        if coat:
            shader.inputs['Coat Weight'].default_value = .06
            shader.inputs['Coat Roughness'].default_value = .42


def garage_reveal(mats, output):
    for obj in bpy.context.scene.objects:
        if obj.name.startswith('Aluminium reveal'):
            obj.data.materials.clear()
            obj.data.materials.append(mats['rubber'])
    for x in (-1.5, 1.5):
        still.box('Dark reveal jamb', (x, .265, 1.18), (.1, .52, 2.24), mats['rubber'], .004)
    still.box('Dark reveal lintel', (0, .265, 2.295), (3.05, .52, .07), mats['rubber'], .004)
    image = bpy.data.images.new('ContactOcclusion', width=32, height=128, alpha=True)
    image.pixels = [component for y in range(128) for x in range(32)
                    for component in (0, 0, 0, .55 * (1 - y / 127) ** 2)]
    image.filepath_raw, image.file_format = str(output / 'garage_contact.png'), 'PNG'
    image.save()
    mat = bpy.data.materials.new('ContactOcclusion')
    mat.use_nodes = True
    mat.surface_render_method = 'BLENDED'
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (0, 0, 0, 1)
    shader.inputs['Roughness'].default_value = 1
    tex = nodes.new('ShaderNodeTexImage'); tex.image = image
    links.new(tex.outputs['Alpha'], shader.inputs['Alpha'])
    def plane(name, vertices, coords):
        obj = still.mesh(name, vertices, [(0, 1, 2, 3)], mat)
        uv = obj.data.uv_layers.new(name='ContactUV')
        for loop, coord in zip(uv.data, coords):
            loop.uv = coord
    plane('Opening base occlusion', [(-1.58, -.35, .009), (1.58, -.35, .009), (1.58, .6, .009), (-1.58, .6, .009)], [(0, 1), (1, 1), (1, 0), (0, 0)])
    for side in (-1, 1):
        edge, outer = side * 1.51, side * 1.72
        plane('Opening wall occlusion', [(outer, -.008, .03), (edge, -.008, .03), (edge, -.008, 2.4), (outer, -.008, 2.4)], [(0, 1), (1, 0), (1, 0), (0, 1)])
    plane('Opening lintel occlusion', [(-1.72, -.008, 2.3), (1.72, -.008, 2.3), (1.72, -.008, 2.47), (-1.72, -.008, 2.47)], [(0, 0), (1, 0), (1, 1), (0, 1)])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--type', choices=('sliding', 'garage', 'swing'), required=True)
    parser.add_argument('--assets', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--work', type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if not all(path.is_dir() for path in (args.assets, args.output, args.work)):
        parser.error('assets, output and work directories must exist')
    started = time.perf_counter()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(20261203)
    scene = bpy.context.scene
    mats = still.materials()
    specification = {'sliding': still.sliding, 'garage': still.garage, 'swing': still.swing}[args.type](mats)
    still.landscape(mats, args.type)
    still.camera(args.type)
    bpy.context.view_layer.update()
    pose, moving = rig(args.type, mats)
    if args.type == 'garage':
        garage_reveal(mats, args.output)
    pose(0)
    originals = {obj: obj.matrix_world.copy() for obj in moving}
    signatures = {obj: [] for obj in moving}
    for frame in (13, 27, 40, OPEN_STEPS):
        pose(frame)
        for obj in moving:
            delta = obj.matrix_world @ originals[obj].inverted()
            signatures[obj].extend(round(value, 4) for row in delta for value in row)
    groups = {}
    for obj in moving:
        groups.setdefault(tuple(signatures[obj]), []).append(obj)
    assert len(groups) == {'sliding': 1, 'swing': 2, 'garage': 4}[args.type]
    assemblies = list(groups.values())
    transforms = []
    for frame in range(OPEN_STEPS + 1):
        pose(frame)
        transforms.append([group[0].matrix_world @ originals[group[0]].inverted() for group in assemblies])
    pose(0)
    for obj in list(scene.objects):
        if obj.type == 'MESH' and any(slot.material and slot.material.name.startswith(('Leaf ', 'Tree bark')) for slot in obj.material_slots):
            bpy.data.objects.remove(obj, do_unlink=True)
    meshes = [obj for obj in scene.objects if obj.type in ('MESH', 'FONT')]
    moving_set = set(moving)
    for obj in meshes:
        bulk = obj.type == 'MESH' and len(obj.data.vertices) > 500
        if (obj not in moving_set and bulk) or obj.name.startswith(('Trapezoid profiled', 'Profiled swing', 'Roof seam')):
            for modifier in list(obj.modifiers):
                if modifier.type in ('BEVEL', 'WEIGHTED_NORMAL'):
                    if modifier.type == 'BEVEL' and obj.name.startswith(('Basketweave driveway', 'Individual clinker')):
                        modifier.segments = 1
                    else:
                        obj.modifiers.remove(modifier)
        if obj.name.startswith('Street and subgrade'):
            obj.scale.x, obj.scale.y = 22 / 70, 28 / 70
    select(meshes)
    bpy.ops.object.convert(target='MESH')
    for obj in meshes:
        uv = obj.data.uv_layers.active or obj.data.uv_layers.new(name='WorldMetres')
        uv.name = 'WorldMetres'
        if obj.name.startswith(('Basketweave driveway', 'Public footway', 'Individual clinker')):
            bm = bmesh.new(); bm.from_mesh(obj.data)
            bmesh.ops.delete(bm, geom=[face for face in bm.faces if face.normal.z < -.01], context='FACES')
            bm.to_mesh(obj.data); bm.free()
    drive_prefixes = ('Motor gearbox', 'Motor lid', 'Motor cooling slot', 'Pinion shaft',
                      'Drive concrete footing', 'Ceiling drive', 'Photocell housing')
    drives = [obj for obj in meshes if obj not in moving_set and obj.name.startswith(drive_prefixes)]
    automation = [join(drives, 'Automation_Static')] if drives else []
    static = join([obj for obj in meshes if obj not in moving_set and obj not in drives], 'StaticSet')
    parts = []
    for index, group in enumerate(assemblies):
        racks = [obj for obj in group if obj.name.startswith(('Continuous animated rack', 'Animated rack teeth'))]
        leaves = [obj for obj in group if obj.name.startswith(('Sliding leaf', 'Trapezoid profiled',
                  'Swing leaf', 'Profiled swing', 'Insulated sectional'))]
        accessories = [obj for obj in group if obj not in racks and obj not in leaves]
        part = join(leaves, f'GateGeometry_{index}')
        parent = bpy.data.objects.new(f'Moving_{args.type}_{index}', None)
        scene.collection.objects.link(parent)
        part.parent = parent
        if accessories:
            details = join(accessories, f'GateAccessories_{index}')
            details.parent = parent
            automation.append(details)
        if racks:
            rack = join(racks, 'Automation_Rack')
            rack.parent = parent
            automation.append(rack)
        parts.append(part)
        for frame, matrices in enumerate(transforms, 1):
            parent.matrix_world = matrices[index]
            parent.rotation_mode = 'QUATERNION'
            parent.keyframe_insert(data_path='location', frame=frame)
            parent.keyframe_insert(data_path='rotation_quaternion', frame=frame)
        parent.matrix_world = Matrix.Identity(4)
    scene.frame_start, scene.frame_end, scene.render.fps = 1, OPEN_STEPS + 1, 24
    scene.frame_set(1)
    for obj in [static] + parts + automation:
        obj.data.validate()
        project_uv(obj)
    native_materials([static] + parts + automation, args.assets, args.output)
    scene['gateType'] = args.type
    scene['baseWidth'], scene['baseHeight'] = [value / 1000 for value in specification['opening_mm']]
    select([static] + parts + automation + [part.parent for part in parts] + [scene.camera])
    gltf = args.work / (args.type + '.gltf')
    bpy.ops.export_scene.gltf(filepath=str(gltf), export_format='GLTF_SEPARATE', use_selection=True,
                              export_animations=True, export_cameras=True, export_extras=True,
                              export_image_format='AUTO', export_jpeg_quality=88,
                              export_texture_dir=str(args.output), export_tangents=False)
    document = json.loads(gltf.read_text())
    for entry in document.get('images', []):
        path = args.output / Path(entry['uri']).name
        if path.suffix == '.png' and path.name != 'garage_contact.png':
            image = bpy.data.images.load(str(path), check_existing=False)
            image.colorspace_settings.name = 'Non-Color'
            target = path.with_suffix('.jpg')
            image.file_format, image.filepath_raw = 'JPEG', str(target)
            image.save()
            entry['uri'] = target.name
            if 'mimeType' in entry:
                entry['mimeType'] = 'image/jpeg'
    for material in document['materials']:
        if material['name'].startswith(('Warm mineral plaster', 'Concrete paver')):
            source = bpy.data.materials[material['name']].node_tree.nodes.get('Principled BSDF')
            material['pbrMetallicRoughness']['baseColorFactor'] = list(source.inputs['Base Color'].default_value)
    for image in document.get('images', []):
        image['uri'] = Path(image['uri']).name
    binary = (args.work / document['buffers'][0]['uri']).read_bytes()
    target = args.output / (args.type + '.glb')
    data = pack(document, binary)
    target.write_bytes(data)
    environment = args.output / 'kloppenheim_06_1k.hdr'
    if not environment.exists():
        sky = bpy.data.images.load(str(args.assets / 'kloppenheim_06_puresky_4k.hdr')).copy()
        sky.scale(1024, 512)
        sky.filepath_raw, sky.file_format = str(environment), 'HDR'
        sky.save()
    record = {'type': args.type, 'seconds': round(time.perf_counter() - started, 2), 'glb_bytes': len(data),
              'glb_gzip_bytes': len(gzip.compress(data, mtime=0)), 'moving_nodes': len(parts),
              'textures': [image['uri'] for image in document.get('images', [])], 'blender': bpy.app.version_string}
    (args.output / (args.type + '.json')).write_text(json.dumps(record, indent=2) + '\n')
    print('WEB_EXPORT ' + json.dumps(record), flush=True)


if __name__ == '__main__':
    main()
