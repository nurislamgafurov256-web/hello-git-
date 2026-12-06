"""Resumable 55-pose opening half. Run in Blender 4.2 LTS, not system Python."""

import argparse
import hashlib
import json
import math
import random
import sys
import time
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_still as still
from loop_timeline import OPEN_STEPS, motor_ease, sectional_panels, valid_png


def center(obj):
    return sum((obj.matrix_world @ Vector(p) for p in obj.bound_box), Vector()) / 8


def anchored_materials(objects):
    copies = {}
    for obj in objects:
        for slot in obj.material_slots:
            old = slot.material
            if old not in copies:
                mat = old.copy()
                nodes, links = mat.node_tree.nodes, mat.node_tree.links
                coord = nodes.new('ShaderNodeTexCoord')
                for link in list(links):
                    if link.from_node.bl_idname == 'ShaderNodeNewGeometry' and link.from_socket.name == 'Position':
                        target = link.to_socket
                        links.remove(link)
                        links.new(coord.outputs['Object'], target)
                copies[old] = mat
            slot.material = copies[old]


def rig(kind, mats):
    objects = list(bpy.context.scene.objects)
    moving, sections = [], []
    if kind == 'sliding':
        prefixes = ('Sliding leaf', 'Trapezoid profiled steel infill', 'Galvanised hex fastener',
                    'Lower cantilever guide beam', 'V-groove roller', 'Roller axle', 'Flush pull')
        moving = [o for o in objects if o.name.startswith(prefixes)]
        for obj in objects:
            if obj.name.startswith(('Rack carrier', 'Steel drive rack teeth')):
                bpy.data.objects.remove(obj, do_unlink=True)
        before = set(bpy.data.objects)
        still.box('Continuous animated rack carrier', (0, -.105, .215), (4.5, .025, .025), mats['zinc'], .001)
        teeth = still.Boxes()
        for i in range(273):
            teeth.add((-2.245 + i * .0165, -.12, .198), (.008, .024, .018), mats['zinc'])
        teeth.finish('Animated rack teeth', .001)
        moving += list(set(bpy.data.objects) - before)
    elif kind == 'swing':
        prefixes = ('Swing leaf', 'Profiled swing infill', 'Galvanised hex fastener', 'Hinge weld plate',
                    'Central lock', 'Handle stem', 'Lever handle', 'Key cylinder', 'Drop bolt')
        moving = [o for o in objects if o.name.startswith(prefixes)]
    else:
        panels = sorted((o for o in objects if o.name.startswith('Insulated sectional panel')), key=lambda o: center(o).z)
        assert len(panels) == 4
        for i, panel in enumerate(panels):
            group = [panel]
            if i == 0:
                group += [o for o in objects if o.name.startswith(('Bottom EPDM weather seal', 'Handle foot', 'Sectional door handle'))]
            if i < 3:
                group += [o for o in objects if o.name.startswith('Inter-section EPDM gasket') and abs(center(o).z - (.63 + .55*i)) < .01]
            sections.append((i, group))
            moving += group
        bpy.data.objects.remove(bpy.data.objects['Garage interior darkness'], do_unlink=True)
        still.box('Garage rear plaster wall', (.8, 5.95, 1.46), (8.4, .16, 2.92), mats['plaster'], .008)
        still.box('Garage interior concrete floor', (0, 3.05, .015), (3.12, 5.35, .04), mats['mortar'], .003)
        for x in [-1.625, 1.625]:
            still.box('Garage bay plaster partition', (x, 3.05, 1.46), (.1, 5.5, 2.92), mats['plaster'], .008)
        for x in [-1.535, 1.535]:
            points = [(x, .57, .12), (x, .57, 2.3)]
            points += [(x, .57 + .3*(1-math.cos(j*math.pi/40)), 2.3+.3*math.sin(j*math.pi/40)) for j in range(1, 21)]
            points += [(x, 3.35, 2.60)]
            for a, b in zip(points, points[1:]):
                still.cylinder('Sectional curved guide track', a, b, .017, mats['zinc'])
            still.cylinder('Track ceiling hanger', (x, 2.8, 2.62), (x, 2.8, 2.90), .012, mats['zinc'])
        still.box('Ceiling drive motor', (0, 3.45, 2.70), (.26, .4, .12), mats['coat'], .02)
        still.box('Ceiling drive rail', (0, 2.0, 2.77), (.045, 2.6, .035), mats['zinc'], .003)
        light = bpy.data.lights.new('Soft garage ambient fill', 'AREA')
        light.energy, light.shape, light.size = 90, 'DISK', 2
        obj = bpy.data.objects.new('Soft garage ambient fill', light)
        bpy.context.collection.objects.link(obj)
        obj.location = (0, 3.4, 2.8)
    assert moving, 'No moving geometry selected'
    anchored_materials(moving)
    bpy.context.view_layer.update()
    originals = {obj: obj.matrix_world.copy() for obj in moving}
    sides = {obj: -1 if center(obj).x < 0 else 1 for obj in moving}

    def pose(index):
        progress = motor_ease(index / OPEN_STEPS)
        if kind == 'sliding':
            for obj in moving:
                obj.matrix_world = Matrix.Translation((-4.10*progress, 0, 0)) @ originals[obj]
        elif kind == 'swing':
            for obj in moving:
                side = sides[obj]
                pivot = Vector((side*2.05, -.025, 0))
                obj.matrix_world = Matrix.Translation(pivot) @ Matrix.Rotation(-side*math.pi/2*progress, 4, 'Z') @ Matrix.Translation(-pivot) @ originals[obj]
        else:
            placements = sectional_panels(progress)
            for i, group in sections:
                old_z = .355 + .55*i
                y, z, angle = placements[i]
                transform = Matrix.Translation((0, y, z)) @ Matrix.Rotation(angle, 4, 'X') @ Matrix.Translation((0, -.23, -old_z))
                for obj in group:
                    obj.matrix_world = transform @ originals[obj]
        bpy.context.view_layer.update()
    return pose, moving


def atomic_json(path, data):
    temp = path.with_suffix('.json.part')
    temp.write_text(json.dumps(data, indent=2) + '\n')
    temp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--type', required=True, choices=['sliding', 'garage', 'swing'])
    parser.add_argument('--directory', required=True, type=Path)
    parser.add_argument('--hdri', required=True, type=Path)
    parser.add_argument('--surfaces', required=True, type=Path)
    parser.add_argument('--samples', type=still.positive, default=64)
    parser.add_argument('--threads', type=still.positive, default=6)
    parser.add_argument('--frames', default='0:54', help='inclusive start:end or comma-separated pose indices')
    parser.add_argument('--validate-only', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if not args.hdri.is_file() or not args.surfaces.is_dir():
        parser.error('HDRI and surface directory must exist')
    if not args.directory.is_dir():
        parser.error('Frame directory must already exist')
    try:
        if ':' in args.frames:
            start, end = map(int, args.frames.split(':'))
            frames = list(range(start, end+1))
        else:
            frames = sorted(set(map(int, args.frames.split(','))))
        if not frames or min(frames) < 0 or max(frames) > OPEN_STEPS:
            raise ValueError()
    except ValueError:
        parser.error('frames must be nonempty indices in 0..54')
    directory = args.directory.resolve()
    asset_paths = [args.hdri] + sorted(args.surfaces.glob('*.jpg'))
    sources = [Path(__file__), Path(still.__file__), Path(__file__).with_name('loop_timeline.py')]
    config = {'type': args.type, 'resolution': [1280, 800], 'samples': args.samples,
              'threshold': .02, 'seed': 20261203, 'threads': args.threads,
              'denoiser': 'OPENIMAGEDENOISE', 'denoising_input_passes': 'RGB_ALBEDO_NORMAL',
              'blender': bpy.app.version_string, 'poses': OPEN_STEPS+1,
              'source_sha256': {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sources},
              'asset_sha256': {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in asset_paths}}
    manifest = directory/'manifest.json'
    if manifest.exists() and json.loads(manifest.read_text()) != config:
        parser.error('Render settings/sources/assets differ from the manifest; use a new frame directory')
    if not manifest.exists() and list(directory.glob('frame_*.png')):
        parser.error('Frames without a manifest cannot be safely resumed')
    atomic_json(manifest, config)
    pending = [i for i in frames if not valid_png(directory/f'frame_{i:04d}.png', 1280, 800)]
    print(f'RESUME: requested={len(frames)} valid_skipped={len(frames)-len(pending)} pending={len(pending)}', flush=True)
    if not pending and not args.validate_only:
        return
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(config['seed'])
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.render.engine = 'CYCLES'
    scene.cycles.device, scene.cycles.samples = 'CPU', args.samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold, scene.cycles.adaptive_min_samples = .02, min(16, args.samples)
    scene.cycles.seed, scene.cycles.use_animated_seed = config['seed'], False
    scene.cycles.use_denoising, scene.cycles.denoiser = True, 'OPENIMAGEDENOISE'
    scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    scene.cycles.denoising_prefilter = 'ACCURATE'
    scene.view_layers[0].cycles.denoising_store_passes = True
    scene.cycles.max_bounces, scene.cycles.diffuse_bounces = 6, 3
    scene.cycles.glossy_bounces, scene.cycles.transmission_bounces = 3, 4
    scene.render.use_persistent_data = True
    scene.render.threads_mode, scene.render.threads = 'FIXED', args.threads
    scene.render.resolution_x, scene.render.resolution_y = 1280, 800
    scene.render.resolution_percentage, scene.render.fps = 100, 24
    scene.render.image_settings.file_format, scene.render.image_settings.color_mode = 'PNG', 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.view_settings.view_transform, scene.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .7
    mats = still.materials()
    still.surface_detail(mats, args.surfaces.resolve())
    {'sliding': still.sliding, 'garage': still.garage, 'swing': still.swing}[args.type](mats)
    still.landscape(mats, args.type)
    still.lighting(args.hdri.resolve())
    still.camera(args.type)
    bpy.context.view_layer.update()
    pose, moving = rig(args.type, mats)
    for index in range(OPEN_STEPS+1):
        pose(index)
        for obj in moving:
            assert all(math.isfinite(v) for row in obj.matrix_world for v in row), obj.name
            if args.type == 'garage':
                for corner in obj.bound_box:
                    p = obj.matrix_world @ Vector(corner)
                    assert p.z < 2.90, f'Ceiling collision: {obj.name}'
                    assert p.z < 2.31 or p.y > .41, f'Lintel collision: {obj.name}'
    print(f'MOTION_CHECK: {len(moving)} moving parts; all 55 poses finite; garage ceiling/lintel clear.', flush=True)
    if args.validate_only:
        return
    for index in pending:
        pose(index)
        target = directory/f'frame_{index:04d}.png'
        temp = directory/f'frame_{index:04d}.part.png'
        scene.render.filepath = str(temp)
        started = time.perf_counter()
        bpy.ops.render.render(write_still=True)
        elapsed = round(time.perf_counter()-started, 3)
        if not valid_png(temp, 1280, 800):
            raise RuntimeError(f'Incomplete frame {temp}')
        temp.replace(target)
        record = {'index': index, 'progress': motor_ease(index/OPEN_STEPS), 'seconds': elapsed, 'bytes': target.stat().st_size}
        atomic_json(target.with_suffix('.json'), record)
        print('FRAME_RESULT '+json.dumps(record), flush=True)


if __name__ == '__main__':
    main()
