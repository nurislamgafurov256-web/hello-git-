"""Cycles irradiance/AO atlases; UV0 stays in metres, UV1 is uniquely packed."""
import math
from pathlib import Path
import tempfile

import bpy
import numpy as np
from mathutils import Vector


def denoise_file(path):
    scene = bpy.context.scene
    image = bpy.data.images.load(str(path), check_existing=False)
    image.colorspace_settings.name = 'Non-Color'
    width, height = image.size
    original = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(original)
    original = original.reshape(height, width, 4)
    mask = original[:, :, :3].max(axis=2) > .004
    safe = mask.copy()
    for axis in (0, 1):
        for offset in range(-5, 6):
            safe &= np.roll(mask, offset, axis=axis)
    old_nodes, old_size = scene.use_nodes, (scene.render.resolution_x, scene.render.resolution_y)
    old_camera = scene.camera
    if not old_camera:
        camera = bpy.data.objects.new('Denoise camera', bpy.data.cameras.new('Denoise camera'))
        scene.collection.objects.link(camera)
        camera.location = (0, -20, 8)
        scene.camera = camera
    scene.use_nodes = True
    scene.render.resolution_x = scene.render.resolution_y = 1
    nodes = scene.node_tree.nodes
    nodes.clear()
    source = nodes.new('CompositorNodeImage')
    source.image = image
    denoise = nodes.new('CompositorNodeDenoise')
    denoise.use_hdr = True
    scene.node_tree.links.new(source.outputs['Image'], denoise.inputs['Image'])
    with tempfile.TemporaryDirectory() as directory:
        target = nodes.new('CompositorNodeOutputFile')
        target.base_path = directory
        target.format.file_format = 'OPEN_EXR'
        scene.node_tree.links.new(denoise.outputs['Image'], target.inputs[0])
        bpy.ops.render.render()
        result = bpy.data.images.load(str(next(Path(directory).glob('*.exr'))))
        result.colorspace_settings.name = 'Non-Color'
        filtered = np.empty(width * height * 4, dtype=np.float32)
        result.pixels.foreach_get(filtered)
        pixels = np.where(safe[:, :, None], filtered.reshape(height, width, 4), original)
        image.pixels.foreach_set(pixels.ravel())
        image.file_format = 'JPEG'
        image.save()
        bpy.data.images.remove(result)
    nodes.clear()
    scene.use_nodes = old_nodes
    scene.render.resolution_x, scene.render.resolution_y = old_size
    scene.camera = old_camera
    if not old_camera:
        bpy.data.objects.remove(camera, do_unlink=True)
    bpy.data.images.remove(image)


def select(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def temporary_wall(x, width, height, bottom=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, .17, bottom + height / 2))
    obj = bpy.context.object
    obj.dimensions = (width, .34, height)
    return obj


def bake_maps(output, objects, zone, size=(2048, 2048), uv_layer='Lightmap'):
    for kind in ('irradiance', 'ao'):
        image = bpy.data.images.new(f'{zone}_{kind}', width=size[0], height=size[1], alpha=False, float_buffer=True)
        image.colorspace_settings.name = 'Non-Color'
        image.generated_color = (0, 0, 0, 1)
        for obj in objects:
            for mat in obj.data.materials:
                node = mat.node_tree.nodes.new('ShaderNodeTexImage')
                node.image = image
                mat.node_tree.nodes.active = node
        select(objects)
        if kind == 'irradiance':
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer=uv_layer)
        else:
            bpy.ops.object.bake(type='AO', uv_layer=uv_layer)
            image.scale(size[0] // 2, size[1] // 2)
        image.filepath_raw = str(output / f'garage_{zone}_{kind}.jpg')
        image.file_format = 'JPEG'
        image.save()
        denoise_file(Path(image.filepath_raw))


def bake_lighting(output, evidence=None):
    if evidence:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(evidence) / 'unlit.blend'))
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.render.bake.margin = 2
    scene.render.bake.use_clear = False
    scene.world.use_nodes = True
    nodes, links = scene.world.node_tree.nodes, scene.world.node_tree.links
    env = nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(str(output / 'kloppenheim_06_1k.hdr'))
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Rotation'].default_value.z = -math.pi / 9
    coord = nodes.new('ShaderNodeTexCoord')
    links.new(coord.outputs['Generated'], mapping.inputs['Vector'])
    links.new(mapping.outputs['Vector'], env.inputs['Vector'])
    links.new(env.outputs['Color'], nodes.get('Background').inputs['Color'])
    nodes.get('Background').inputs['Strength'].default_value = .35
    sun = bpy.data.lights.new('Matched warm side sun', 'SUN')
    sun.energy, sun.angle, sun.color = 3, .06, (1, .78, .55)
    obj = bpy.data.objects.new(sun.name, sun)
    scene.collection.objects.link(obj)
    obj.rotation_euler = Vector((7, 5, -5.5)).to_track_quat('-Z', 'Y').to_euler()
    for z, power in ((2.2, 230), (5, 170)):
        lamp = bpy.data.lights.new('Warm workshop area', 'AREA')
        lamp.energy, lamp.color, lamp.shape, lamp.size = power, (1, .59, .28), 'DISK', 1.1
        obj = bpy.data.objects.new(lamp.name, lamp)
        scene.collection.objects.link(obj)
        obj.location = (0, z, 4.04)
    groups = {'exterior': [], 'interior': []}
    for obj in list(scene.objects):
        if obj.type != 'MESH' or any(s in obj.name for s in ('Meadow', 'hedge', 'Driveway batch')):
            continue
        zone = obj.get('lightingZone', 'exterior')
        groups[zone].append(obj)
        obj['lightingZone'] = zone
        obj.data.uv_layers.new(name='Lightmap')
        obj.data.uv_layers.active_index = 1
        for mat in obj.data.materials:
            uv = mat.node_tree.nodes.new('ShaderNodeUVMap')
            uv.uv_map = 'WorldMetres'
            for node in list(mat.node_tree.nodes):
                if node.type == 'TEX_IMAGE':
                    mat.node_tree.links.new(uv.outputs['UV'], node.inputs['Vector'])
    for zone, objects in groups.items():
        select(objects)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004, area_weight=1)
        bpy.ops.object.mode_set(mode='OBJECT')
        if zone == 'exterior':
            walls = [temporary_wall(0, 6.24, 3.66)]
        else:
            walls = [temporary_wall(-2.56, 1.12, 3.66), temporary_wall(2.56, 1.12, 3.66),
                     temporary_wall(0, 4, 1.16, 2.5)]
        bake_maps(output, objects, zone)
        if zone == 'exterior':
            bpy.ops.mesh.primitive_plane_add(size=2, location=(0, -.0005, 1.83), rotation=(math.pi / 2, 0, 0))
            proxy = bpy.context.object
            proxy.scale = (3.12, 1.83, 1)
            proxy.data.materials.append(bpy.data.materials['FacadePlaster'].copy())
            bake_maps(output, [proxy], 'infill', (1024, 512), proxy.data.uv_layers.active.name)
            bpy.data.objects.remove(proxy, do_unlink=True)
        for wall in walls:
            bpy.data.objects.remove(wall, do_unlink=True)
    for objects in groups.values():
        for obj in objects:
            obj.data.uv_layers.active_index = 0
            obj.data.uv_layers[0].active_render = True
    if evidence:
        camera = bpy.data.cameras.new('Cycles lighting reference')
        obj = bpy.data.objects.new(camera.name, camera)
        scene.collection.objects.link(obj)
        obj.location = (-6, -15, 5.2)
        obj.rotation_euler = (Vector((0, 0, 2.1)) - obj.location).to_track_quat('-Z', 'Y').to_euler()
        camera.lens = 40
        scene.camera = obj
        scene.render.resolution_x, scene.render.resolution_y = 1280, 960
        scene.render.resolution_percentage = 100
        scene.view_settings.view_transform = 'AgX'
        scene.render.filepath = str(Path(evidence) / 'cycles_reference.png')
        scene.render.image_settings.file_format = 'PNG'
        bpy.ops.render.render(write_still=True)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in scene.objects:
        if obj.type == 'MESH':
            obj.select_set(True)
