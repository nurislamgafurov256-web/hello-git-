"""Metre-scale architectural approval stills. Run with Blender 4.2 LTS --background."""

import argparse
import json
import math
import random
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector


def rgb(value):
    values = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values) + (1,)


def material(name, color, roughness=.6, metallic=0, grain=0, scale=90):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = rgb(color)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    position = nodes.new('ShaderNodeNewGeometry')
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 3
    links.new(position.outputs['Position'], noise.inputs['Vector'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .32
    bump.inputs['Distance'].default_value = grain
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    macro = nodes.new('ShaderNodeTexNoise')
    macro.inputs['Scale'].default_value = 3.5
    macro.inputs['Detail'].default_value = 4
    links.new(position.outputs['Position'], macro.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    base = rgb(color)
    ramp.color_ramp.elements[0].color = tuple(v * .78 for v in base[:3]) + (1,)
    ramp.color_ramp.elements[1].color = tuple(min(1, v * 1.08) for v in base[:3]) + (1,)
    links.new(macro.outputs['Fac'], ramp.inputs[0])
    links.new(ramp.outputs['Color'], shader.inputs['Base Color'])
    rough = nodes.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value = max(.03, roughness - .07)
    rough.inputs['To Max'].default_value = min(1, roughness + .09)
    links.new(noise.outputs['Fac'], rough.inputs['Value'])
    links.new(rough.outputs['Result'], shader.inputs['Roughness'])
    return mat


def materials():
    mats = {
        'coat': material('RAL 7016 satin powder coat; orange peel 0.12 mm', '383E42', .43, .08, .00012, 750),
        'aluminium': material('Brushed aluminium', 'BCC1C2', .28, .95, .000045, 850),
        'zinc': material('Galvanised steel', '929C9D', .34, .94, .0001, 130),
        'rubber': material('EPDM seals and dark plastic', '181B1C', .69, 0, .0001, 400),
        'plaster': material('Warm mineral plaster', 'DEDCD4', .86, 0, .0013, 150),
        'mortar': material('Recessed warm grey mortar', '807D71', .92, 0, .0009, 130),
        'cap': material('Cut limestone coping', 'ACA99C', .76, 0, .0007, 110),
        'asphalt': material('Weathered asphalt aggregate', '484C4C', .89, 0, .002, 450),
        'soil': material('Soil and leaf litter', '403A2C', .96, 0, .006, 60),
        'lawn': material('Lawn undergrowth', '4B5434', .9, 0, .004, 100),
        'bark': material('Tree bark', '514B3C', .95, 0, .004, 50),
        'glass': material('Double glazing', '99A8AC', .09, .08),
    }
    coat = mats['coat'].node_tree.nodes.get('Principled BSDF')
    coat.inputs['Coat Weight'].default_value = .06
    coat.inputs['Coat Roughness'].default_value = .42
    mats['glass'].node_tree.nodes.get('Principled BSDF').inputs['Transmission Weight'].default_value = .65
    mats['pavers'] = [material(f'Concrete paver batch {i}', c, .83, 0, .0007, 650)
                      for i, c in enumerate(['87877F', '8E8E84', '8A8A81', '949287', '888A82', '919085'])]
    mats['bricks'] = [material(f'Fired clinker batch {i}', c, .87, 0, .0013, 180)
                      for i, c in enumerate(['7F6B5A', '8D7761', '706658', '97826B', '817969', '695F54'])]
    mats['leaves'] = [material(f'Leaf {i}', c, .58, 0, .00004, 160)
                      for i, c in enumerate(['59623B', '697742', '737E4C', '455832', '7C824C', '56683C'])]
    for mat in mats['leaves']:
        shader = mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Subsurface Weight'].default_value = .055
        shader.inputs['Subsurface Radius'].default_value = (.15, .3, .07)
    mats['wood'] = []
    for i, c in enumerate(['75624A', '7D6A51', '88755C', '6E604D']):
        mat = material(f'Weathered thermowood {i}', c, .7, 0, .0008, 2)
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        stretch = nodes.new('ShaderNodeVectorMath')
        stretch.operation = 'MULTIPLY'
        stretch.inputs[1].default_value = (.5, 80, 38)
        position = next(n for n in nodes if n.bl_idname == 'ShaderNodeNewGeometry')
        noise = next(n for n in nodes if n.bl_idname == 'ShaderNodeTexNoise')
        links.new(position.outputs['Position'], stretch.inputs[0])
        links.new(stretch.outputs['Vector'], noise.inputs['Vector'])
        ramp = next(n for n in nodes if n.bl_idname == 'ShaderNodeValToRGB')
        links.new(noise.outputs['Fac'], ramp.inputs[0])
        mats['wood'].append(mat)
    for key in ['coat', 'plaster', 'cap']:
        nodes, links = mats[key].node_tree.nodes, mats[key].node_tree.links
        position = next(n for n in nodes if n.bl_idname == 'ShaderNodeNewGeometry')
        separate = nodes.new('ShaderNodeSeparateXYZ')
        links.new(position.outputs['Position'], separate.inputs[0])
        height = nodes.new('ShaderNodeMapRange')
        height.inputs['From Max'].default_value = .32
        height.inputs['To Min'].default_value = .18
        height.inputs['To Max'].default_value = 0
        links.new(separate.outputs['Z'], height.inputs['Value'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[2].default_value = (.42, .36, .25, 1)
        shader = nodes.get('Principled BSDF')
        original = shader.inputs['Base Color'].links[0].from_socket
        links.new(original, mix.inputs[1])
        links.new(height.outputs['Result'], mix.inputs[0])
        links.new(mix.outputs[0], shader.inputs['Base Color'])
    return mats


def mesh(name, vertices, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(mat)
    return obj


def surface_detail(mats, directory):
    for key, asset, scale, depth in [('plaster', 'plastered_wall_04', .5, .0018),
                                    ('pavers', 'concrete_floor_worn_001', .8, .0012),
                                    ('wood', 'wood_table_001', .6, .0007)]:
        group = mats[key] if isinstance(mats[key], list) else [mats[key]]
        images = {}
        for suffix in ['diff', 'rough', 'disp']:
            image = bpy.data.images.load(str(directory / f'{asset}_{suffix}_2k.jpg'), check_existing=True)
            image.colorspace_settings.name = 'sRGB' if suffix == 'diff' else 'Non-Color'
            images[suffix] = image
        for mat in group:
            nodes, links = mat.node_tree.nodes, mat.node_tree.links
            shader = nodes.get('Principled BSDF')
            position = nodes.new('ShaderNodeNewGeometry')
            mapping = nodes.new('ShaderNodeVectorMath')
            mapping.operation = 'SCALE'
            mapping.inputs['Scale'].default_value = scale
            links.new(position.outputs['Position'], mapping.inputs[0])
            if key == 'wood':
                separate, combine = nodes.new('ShaderNodeSeparateXYZ'), nodes.new('ShaderNodeCombineXYZ')
                links.new(position.outputs['Position'], separate.inputs[0])
                links.new(separate.outputs['Z'], combine.inputs['X'])
                links.new(separate.outputs['X'], combine.inputs['Y'])
                links.new(combine.outputs[0], mapping.inputs[0])
            textures = {}
            for suffix, image in images.items():
                texture = nodes.new('ShaderNodeTexImage')
                texture.image, texture.projection, texture.projection_blend = image, 'BOX', .12
                if key == 'wood':
                    texture.projection = 'FLAT'
                links.new(mapping.outputs['Vector'], texture.inputs['Vector'])
                textures[suffix] = texture
            grey = nodes.new('ShaderNodeRGBToBW')
            links.new(textures['diff'].outputs['Color'], grey.inputs[0])
            detail = nodes.new('ShaderNodeMapRange')
            detail.inputs['From Max'].default_value = .8
            detail.inputs['To Min'].default_value = .55
            detail.inputs['To Max'].default_value = 1.35
            links.new(grey.outputs[0], detail.inputs[0])
            multiply = nodes.new('ShaderNodeMixRGB')
            multiply.blend_type = 'MULTIPLY'
            multiply.inputs[0].default_value = .85
            original = shader.inputs['Base Color'].links[0].from_socket
            links.new(original, multiply.inputs[1])
            links.new(detail.outputs['Result'], multiply.inputs[2])
            links.new(multiply.outputs[0], shader.inputs['Base Color'])
            links.new(textures['rough'].outputs['Color'], shader.inputs['Roughness'])
            bump = nodes.new('ShaderNodeBump')
            bump.inputs['Distance'].default_value = depth
            bump.inputs['Strength'].default_value = .45
            original_normal = shader.inputs['Normal'].links[0].from_socket
            links.new(original_normal, bump.inputs['Normal'])
            links.new(textures['disp'].outputs['Color'], bump.inputs['Height'])
            links.new(bump.outputs['Normal'], shader.inputs['Normal'])


def bevel(obj, width=.003, segments=3):
    mod = obj.modifiers.new('Manufactured edge radius', 'BEVEL')
    mod.width, mod.segments = width, segments
    mod.harden_normals = True
    normals = obj.modifiers.new('Face weighted normals', 'WEIGHTED_NORMAL')
    normals.keep_sharp = True
    return obj


class Boxes:
    def __init__(self):
        self.vertices, self.faces, self.indices, self.materials = [], [], [], []

    def add(self, position, size, mat, rotation=0):
        if mat not in self.materials:
            self.materials.append(mat)
        index = self.materials.index(mat)
        x, y, z = position
        dx, dy, dz = (s / 2 for s in size)
        offset = len(self.vertices)
        for vx, vy, vz in [(-dx, -dy, -dz), (dx, -dy, -dz), (dx, dy, -dz), (-dx, dy, -dz),
                           (-dx, -dy, dz), (dx, -dy, dz), (dx, dy, dz), (-dx, dy, dz)]:
            self.vertices.append((x + vx * math.cos(rotation) - vy * math.sin(rotation),
                                  y + vx * math.sin(rotation) + vy * math.cos(rotation), z + vz))
        for face in [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
            self.faces.append(tuple(offset + i for i in face))
            self.indices.append(index)

    def finish(self, name, radius=.002):
        obj = mesh(name, self.vertices, self.faces, self.materials[0])
        for mat in self.materials[1:]:
            obj.data.materials.append(mat)
        for poly, index in zip(obj.data.polygons, self.indices):
            poly.material_index = index
        return bevel(obj, radius, 2)


def box(name, pos, size, mat, radius=.003):
    boxes = Boxes()
    boxes.add(pos, size, mat)
    return boxes.finish(name, radius)


def cylinder(name, start, end, radius, mat, radius2=None, sides=20):
    length = (Vector(end) - Vector(start)).length
    if radius2 is None:
        radius2 = radius
    vertices = [(r * math.cos(i * math.tau / sides), r * math.sin(i * math.tau / sides), z)
                for r, z in [(radius, -length / 2), (radius2, length / 2)] for i in range(sides)]
    faces = [(i, (i + 1) % sides, (i + 1) % sides + sides, i + sides) for i in range(sides)]
    faces += [tuple(reversed(range(sides))), tuple(range(sides, sides * 2))]
    obj = mesh(name, vertices, faces, mat)
    obj.location = (Vector(start) + Vector(end)) / 2
    obj.rotation_euler = (Vector(end) - Vector(start)).to_track_quat('Z', 'Y').to_euler()
    for poly in obj.data.polygons[:sides]:
        poly.use_smooth = True
    return bevel(obj, min(.0015, radius / 5), 2)


def fastener(pos, mats):
    x, y, z = pos
    cylinder('Galvanised hex fastener', (x, y, z), (x, y - .004, z), .006, mats['zinc'], sides=6)


def profiled_sheet(name, width, height, center, mats):
    x, y, z = center
    count = round(width / .14)
    pitch = width / count
    points = []
    for i in range(count):
        for f, depth in [(0, 0), (.21, 0), (.34, -.021), (.64, -.021), (.77, 0), (1, 0)]:
            points.append((x - width / 2 + (i + f) * pitch, y + depth))
    vertices = [(px, py, pz) for pz in [z - height / 2, z + height / 2] for px, py in points]
    n = len(points)
    faces = [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)]
    obj = mesh(name, vertices, faces, mats['coat'])
    solid = obj.modifiers.new('0.7 mm steel sheet', 'SOLIDIFY')
    solid.thickness = .0007
    bevel(obj, .0008, 2)
    for i in range(1, count, 3):
        for pz in [z - height / 2 + .09, z + height / 2 - .09]:
            fastener((x - width / 2 + (i + .49) * pitch, y - .023, pz), mats)


def gate_frame(center, width, height, mats, name):
    x, y, z = center
    for px in [x - width / 2 + .04, x + width / 2 - .04]:
        box(name + ' stile 80×50', (px, y, z), (.08, .05, height), mats['coat'], .003)
    for pz in [z - height / 2 + .04, z + height / 2 - .04]:
        box(name + ' rail 80×50', (x, y, pz), (width - .16, .05, .08), mats['coat'], .003)


def capped_post(x, y, height, mats):
    box('120×120 steel post', (x, y, height / 2), (.12, .12, height), mats['coat'], .004)
    box('Pressed post cap with overhang', (x, y, height + .008), (.132, .132, .016), mats['coat'], .003)
    box('Post base plate', (x, y, .017), (.24, .23, .018), mats['zinc'], .003)
    for dx in [-.085, .085]:
        for dy in [-.08, .08]:
            cylinder('M12 foundation bolt', (x + dx, y + dy, .026), (x + dx, y + dy, .038), .01, mats['zinc'], sides=6)


def brick_strip(x0, x1, y, height, mats):
    box('Mortar bed', ((x0 + x1) / 2, y + .04, height / 2), (x1 - x0, .11, height), mats['mortar'], .004)
    batch = Boxes()
    for row in range(round(height / .075)):
        z = .038 + row * .075
        x = x0 - (.14 if row % 2 else 0)
        while x < x1:
            left, right = max(x0, x), min(x1, x + .272)
            if right - left > .015:
                batch.add(((left + right) / 2, y - random.uniform(0, .003), z),
                          (right - left, .075, .066), random.choice(mats['bricks']))
            x += .28
    batch.finish('Individual clinker bricks with recessed joints', .003)


def fence(mats):
    for side in [-1, 1]:
        for k in range(4):
            x = side * (2.39 + k * 2.35)
            box('Rendered boundary pier', (x, .22, 1.08), (.36, .4, 2.16), mats['plaster'], .012)
            box('Pier limestone cap', (x, .22, 2.18), (.42, .46, .06), mats['cap'], .008)
            if k < 3:
                mid = x + side * 1.175
                brick_strip(mid - 1.0, mid + 1.0, .12, .45, mats)
                box('Plinth coping', (mid, .18, .47), (2.0, .31, .05), mats['cap'], .006)
                for row in range(10):
                    box('Horizontal thermowood fence board', (mid, .24, .58 + row * .145),
                        (1.99, .055, .125), random.choice(mats['wood']), .003)
                for px in [mid - .83, mid + .83]:
                    box('Fence support', (px, .295, 1.25), (.04, .035, 1.52), mats['coat'], .002)


def sliding(mats):
    width, height = 4.0, 2.0
    z = .115 + height / 2
    gate_frame((0, -.055, z), width, height, mats, 'Sliding leaf')
    profiled_sheet('Trapezoid profiled steel infill', width - .16, height - .16, (0, -.072, z), mats)
    box('Lower cantilever guide beam', (0, -.025, .105), (4.18, .105, .13), mats['coat'], .004)
    for px in [-2.13, 2.13]:
        capped_post(px, .03, 2.22, mats)
        box('Photocell housing', (px, -.046, .66), (.055, .025, .085), mats['rubber'], .009)
    box('Floor rail anchor strip', (-1.97, -.025, .008), (8.02, .035, .012), mats['zinc'], .001)
    cylinder('Round ground rail', (-5.98, -.025, .017), (2.04, -.025, .017), .006, mats['zinc'])
    for px in [-1.52, 1.42]:
        profile = [(-.045, .068), (-.012, .068), (0, .062), (.012, .068), (.045, .068)]
        vertices = [(px + r * math.cos(i * math.tau / 32), -.025 + y, .085 + r * math.sin(i * math.tau / 32))
                    for y, r in profile for i in range(32)]
        faces = [(row * 32 + i, row * 32 + (i + 1) % 32, (row + 1) * 32 + (i + 1) % 32, (row + 1) * 32 + i)
                 for row in range(len(profile) - 1) for i in range(32)]
        faces += [tuple(reversed(range(32))), tuple(range(128, 160))]
        bevel(mesh('V-groove roller in contact with floor rail', vertices, faces, mats['zinc']), .001)
        cylinder('Roller axle', (px, -.077, .085), (px, -.07, .085), .012, mats['aluminium'], sides=6)
    for zc in [.19, 1.7]:
        box('Catcher backplate', (2.055, -.06, zc), (.04, .17, .15), mats['zinc'], .002)
        for dz in [-.064, .064]:
            box('Catcher jaw', (2.015, -.07, zc + dz), (.12, .15, .018), mats['zinc'], .002)
    box('Rack carrier', (0, -.105, .215), (3.96, .025, .025), mats['zinc'], .001)
    teeth = Boxes()
    for i in range(238):
        teeth.add((-1.97 + i * .0165, -.12, .198), (.008, .024, .018), mats['zinc'])
    teeth.finish('Steel drive rack teeth', .001)
    box('Drive concrete footing', (-2.0, -.38, .055), (.47, .44, .11), mats['cap'], .012)
    box('Motor gearbox', (-2.0, -.38, .255), (.27, .25, .32), mats['coat'], .026)
    box('Motor lid', (-2.0, -.38, .428), (.29, .27, .035), mats['rubber'], .01)
    for i in range(5):
        box('Motor cooling slot', (-2.0, -.508, .25 + i * .018), (.13, .003, .004), mats['rubber'], .001)
    cylinder('Pinion shaft', (-2.0, -.29, .205), (-2.0, -.12, .205), .027, mats['zinc'])
    box('Flush pull', (1.55, -.12, 1.11), (.035, .025, .18), mats['aluminium'], .005)
    fence(mats)
    return {'opening_mm': [4000, 2000], 'ral': '7016', 'state': 'closed'}


def swing(mats):
    width, height = 4.0, 1.9
    for side in [-1, 1]:
        center = side * 1.005
        gate_frame((center, 0, 1.07), 1.97, height, mats, 'Swing leaf')
        profiled_sheet('Profiled swing infill', 1.81, height - .16, (center, -.017, 1.07), mats)
        for z in [.38, 1.69]:
            box('Hinge weld plate', (side * 2.07, .01, z), (.16, .07, .11), mats['coat'], .003)
            cylinder('Adjustable bearing hinge', (side * 2.05, -.025, z - .065), (side * 2.05, -.025, z + .065), .022, mats['zinc'])
            cylinder('Hinge pin cap', (side * 2.05, -.025, z + .065), (side * 2.05, -.025, z + .073), .027, mats['aluminium'])
        capped_post(side * 2.15, .035, 2.18, mats)
    box('Central lock escutcheon', (.07, -.043, 1.07), (.055, .012, .24), mats['aluminium'], .005)
    cylinder('Handle stem', (.07, -.05, 1.12), (.07, -.10, 1.12), .011, mats['zinc'])
    cylinder('Lever handle', (.07, -.105, 1.12), (.22, -.105, 1.12), .012, mats['aluminium'])
    cylinder('Key cylinder', (.07, -.05, 1.02), (.07, -.059, 1.02), .013, mats['zinc'])
    box('Drop bolt', (-.055, -.035, .28), (.018, .02, .35), mats['zinc'], .002)
    fence(mats)
    return {'opening_mm': [4000, 1900], 'ral': '7016', 'state': 'closed'}


def window(x, y, z, width, height, mats):
    box('Window shadow cavity', (x, y + .055, z), (width + .09, .08, height + .09), mats['rubber'], .005)
    box('Reflective glazing', (x, y - .005, z), (width, .014, height), mats['glass'], .002)
    for px in [x - width / 2, x + width / 2]:
        box('Window jamb', (px, y - .025, z), (.035, .055, height + .035), mats['coat'], .002)
    for pz in [z - height / 2, z + height / 2]:
        box('Window rail', (x, y - .025, pz), (width, .055, .035), mats['coat'], .002)
    box('Window stone sill', (x, y - .065, z - height / 2 - .035), (width + .13, .21, .045), mats['cap'], .005)


def garage(mats):
    for x0, x1 in [(-3.5, -1.52), (1.52, 2.95), (3.94, 5.1)]:
        box('Insulated facade pier', ((x0 + x1) / 2, .2, 1.46), (x1 - x0, .4, 2.92), mats['plaster'], .009)
        brick_strip(x0, x1, -.012, .45, mats)
    box('Solid lintel over garage opening', (0, .2, 2.615), (3.04, .4, .61), mats['plaster'], .008)
    box('Lintel over entrance', (3.445, .2, 2.66), (.99, .4, .52), mats['plaster'], .008)
    box('Right side return', (5.0, 3.1, 1.46), (.2, 5.8, 2.92), mats['plaster'], .01)
    box('Left side return', (-3.4, 3.1, 1.46), (.2, 5.8, 2.92), mats['plaster'], .01)
    box('Flat roof fascia', (.8, 2.8, 2.965), (9.0, 6.3, .12), mats['coat'], .009)
    box('Zinc drip edge', (.8, -.36, 2.94), (9.02, .04, .035), mats['zinc'], .003)
    box('Garage interior darkness', (0, 5.5, 1.35), (3.5, .12, 2.7), mats['rubber'])
    for px in [-1.48, 1.48]:
        box('Door frame seal', (px, .165, 1.18), (.048, .06, 2.22), mats['rubber'], .004)
        box('Aluminium reveal', (px + math.copysign(.032, px), .25, 1.18), (.018, .16, 2.24), mats['aluminium'], .002)
    box('Top frame seal', (0, .165, 2.278), (2.98, .055, .035), mats['rubber'], .003)
    for i in range(4):
        z = .08 + .55 * (i + .5)
        front = [(.2025, -.271), (.2025, -.11), (.206, -.10), (.206, -.09), (.2025, -.08),
                 (.2025, .08), (.206, .09), (.206, .10), (.2025, .11), (.2025, .271)]
        profile = front + [(.2575, .271), (.2575, -.271)]
        n = len(profile)
        vertices = [(x, y, z + dz) for x in [-1.47, 1.47] for y, dz in profile]
        faces = [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
        faces += [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
        bevel(mesh('Insulated sectional panel with recessed pressed beads', vertices, faces, mats['coat']), .002, 3)
    for i in range(1, 4):
        box('Inter-section EPDM gasket', (0, .27, .08 + .55 * i), (2.97, .018, .028), mats['rubber'], .002)
    box('Bottom EPDM weather seal', (0, .22, .078), (2.95, .065, .028), mats['rubber'], .005)
    for px in [.88, 1.02]:
        cylinder('Handle foot', (px, .195, .46), (px, .155, .46), .012, mats['coat'])
    cylinder('Sectional door handle', (.88, .15, .46), (1.02, .15, .46), .014, mats['aluminium'])
    box('Entrance door', (3.445, .16, 1.22), (.94, .065, 2.35), mats['wood'][1], .006)
    for i in range(9):
        box('Entrance door groove', (3.01 + i * .105, .123, 1.22), (.003, .005, 2.3), mats['rubber'], .0008)
    cylinder('Entrance pull', (3.78, .07, .95), (3.78, .07, 1.42), .012, mats['aluminium'])
    for pz in [1.0, 1.36]:
        cylinder('Pull mount', (3.78, .07, pz), (3.78, .14, pz), .01, mats['aluminium'])
    box('Entrance threshold', (3.445, -.15, .035), (1.12, .5, .07), mats['cap'], .006)
    window(-2.55, -.027, 1.8, .53, .7, mats)
    for px in [-1.83, 1.85]:
        cylinder('Downlight wall sconce', (px, -.08, 1.98), (px, -.08, 2.19), .045, mats['coat'])
        cylinder('Sconce glass', (px, -.08, 1.972), (px, -.08, 1.98), .04, mats['glass'])
    text = bpy.data.curves.new('House number', 'FONT')
    text.body, text.size, text.extrude, text.bevel_depth = '24', .14, .0015, .0004
    obj = bpy.data.objects.new('House number 24', text)
    bpy.context.collection.objects.link(obj)
    obj.location, obj.rotation_euler = (2.62, -.014, 1.4), (math.pi / 2, 0, 0)
    text.materials.append(mats['coat'])
    box('Upper storey behind garage', (3.8, 4.8, 3.8), (4.5, 4.4, 2.2), mats['plaster'], .012)
    box('Upper storey coping', (3.8, 4.8, 4.93), (4.7, 4.6, .12), mats['coat'], .008)
    window(3.8, 2.57, 3.95, 2.4, 1.15, mats)
    return {'opening_mm': [3000, 2200], 'ral': '7016', 'state': 'closed'}


def foliage(name, centers, count, mats, size=.12):
    vertices, faces, indices = [], [], []
    for _ in range(count):
        center, radius = random.choice(centers)
        offset = Vector((random.gauss(0, .45), random.gauss(0, .45), random.gauss(0, .4)))
        if offset.length > 1:
            offset.normalize()
        p = Vector(center) + offset * radius
        direction = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-.6, .8))).normalized()
        across = direction.cross(Vector((0, 0, 1))).normalized()
        length = size * random.uniform(.65, 1.35)
        width = length * .32
        n = len(vertices)
        vertices += [p, p + direction * length * .48 + across * width,
                     p + direction * length + Vector((0, 0, -.013)),
                     p + direction * length * .48 - across * width,
                     p + direction * length * .48 + Vector((0, 0, .007))]
        faces += [(n, n + 1, n + 4), (n + 1, n + 2, n + 4), (n + 2, n + 3, n + 4), (n + 3, n, n + 4)]
        indices += [random.randrange(len(mats['leaves']))] * 4
    obj = mesh(name, vertices, faces, mats['leaves'][0])
    for mat in mats['leaves'][1:]:
        obj.data.materials.append(mat)
    for p, index in zip(obj.data.polygons, indices):
        p.material_index = index
        p.use_smooth = True


def tree(x, y, height, mats):
    cylinder('Tree trunk', (x, y, 0), (x + .08, y, height * .45), .13, mats['bark'], .065, sides=12)
    centers = []
    for leader in range(3):
        angle = leader * 2.1 + random.uniform(-.3, .3)
        start = Vector((x + .08, y, height * .36))
        middle = Vector((x + math.cos(angle) * .34, y + math.sin(angle) * .34, height * .65))
        tip = Vector((x + math.cos(angle) * .8, y + math.sin(angle) * .8, height * random.uniform(.87, .96)))
        cylinder('Tree leader lower', start, middle, .061, mats['bark'], .03, sides=12)
        cylinder('Tree leader upper', middle, tip, .03, mats['bark'], .009, sides=10)
        centers.append((tip, .8))
        for i in range(8):
            base = start.lerp(tip, .25 + i * .085)
            azimuth = angle + i * 2.4
            reach = random.uniform(.75, 1.5)
            end = base + Vector((math.cos(azimuth) * reach, math.sin(azimuth) * reach, random.uniform(.35, .8)))
            bend = base.lerp(end, .48) + Vector((0, 0, .13))
            cylinder('Curved secondary branch', base, bend, .023, mats['bark'], .012, sides=8)
            cylinder('Tapered twig', bend, end, .012, mats['bark'], .003, sides=8)
            centers.append((end, .8))
    foliage('Individual background tree leaves', centers, 14000, mats, .13)


def grass_patch(x0, x1, y0, y1, mats):
    box('Earth below grass', ((x0 + x1) / 2, (y0 + y1) / 2, -.017), (x1 - x0, y1 - y0, .045), mats['lawn'], .01)
    vertices, faces = [], []
    for _ in range(round((x1 - x0) * (y1 - y0) * 160)):
        x, y = random.uniform(x0, x1), random.uniform(y0, y1)
        height = random.uniform(.045, .115)
        angle = random.uniform(0, math.tau)
        w = random.uniform(.002, .004)
        dx, dy = math.cos(angle) * w, math.sin(angle) * w
        lean = Vector((math.sin(angle) * height * .25, math.cos(angle) * height * .25, 0))
        n = len(vertices)
        vertices += [(x - dx, y - dy, 0), (x + dx, y + dy, 0),
                     (x + dx * .4 + lean.x, y + dy * .4 + lean.y, height * .65),
                     (x - dx * .4 + lean.x, y - dy * .4 + lean.y, height * .65),
                     (x + lean.x * 1.8, y + lean.y * 1.8, height)]
        faces += [(n, n + 1, n + 2, n + 3), (n + 3, n + 2, n + 4)]
    mesh('Mown grass blades', vertices, faces, mats['leaves'][1])


def landscape(mats, kind):
    box('Street and subgrade', (0, 0, -.2), (70, 70, .32), mats['asphalt'], .01)
    box('Compacted bedding below driveway', (0, 3.08, -.045), (6.16, 12.32, .05), mats['mortar'], .003)
    paving = Boxes()
    for ix in range(-14, 14):
        for iy in range(-14, 42):
            x, y = ix * .22 + .11, iy * .22 + .11
            for sign in [-1, 1]:
                z = -.012 + random.uniform(-.0015, .0015)
                if (ix + iy) % 2:
                    pos, size = (x + sign * .055, y, z), (.106, .216, .032)
                else:
                    pos, size = (x, y + sign * .055, z), (.216, .106, .032)
                paving.add(pos, size, random.choice(mats['pavers']), random.uniform(-.001, .001))
    paving.finish('Basketweave driveway pavers; 4 mm joints', .0022)
    curb = Boxes()
    for side in [-1, 1]:
        x = side * 3.17
        for i in range(22):
            curb.add((x, -2.8 + i * .55, .034), (.13, .542, .11), mats['cap'])
        grass_patch(min(side * 3.25, side * 11), max(side * 3.25, side * 11), -1.7, 12, mats)
        walk = Boxes()
        for i in range(14):
            walk.add((side * (3.5 + i * .6), -2.25, -.008), (.593, 1.1, .045), random.choice(mats['pavers']))
        walk.finish('Public footway slabs', .004)
        for i in range(8):
            px = side * (3.42 + random.uniform(0, .75))
            py = 1.0 + i * .7
            foliage('Shrub leaves', [((px, py, .4), .48)], 380, mats, .075)
    curb.finish('Slightly rounded kerbstones', .008)
    for x, y, h in [(-5.8, 6.6, 5.8), (5.0, 8.2, 6.4), (-8, 12, 7.2), (9, 13, 7.6)]:
        tree(x, y, h, mats)
    litter = Boxes()
    for _ in range(80):
        side = random.choice([-1, 1])
        litter.add((side * random.uniform(2.9, 3.1), random.uniform(-2.8, 5), .007),
                   (random.uniform(.014, .034), .008, .0015), random.choice(mats['bricks']), random.uniform(0, math.tau))
    litter.finish('A few dry leaves at driveway margins', .0005)
    if kind != 'garage':
        box('House beyond gate', (.7, 9.2, 1.6), (7.4, 5.4, 3.2), mats['plaster'], .012)
        for x in [-1.8, .4, 2.6]:
            window(x, 6.47, 1.7, 1.35, 1.5, mats)
        mesh('Plastered gable infill',
             [(-3.02, 6.49, 3.19), (4.42, 6.49, 3.19), (4.42, 6.49, 3.27),
              (.7, 6.49, 4.60), (-3.02, 6.49, 3.27)], [(0, 1, 2, 3, 4)], mats['plaster'])
        window(.7, 6.445, 3.7, .5, .35, mats)
        roof = mesh('Pitched standing seam roof',
                    [(-3.2, 6.2, 3.25), (4.6, 6.2, 3.25), (.7, 6.2, 4.65),
                     (-3.2, 12.2, 3.25), (4.6, 12.2, 3.25), (.7, 12.2, 4.65)],
                    [(0, 3, 5, 2), (2, 5, 4, 1)], mats['coat'])
        solid = roof.modifiers.new('Roof sheet thickness', 'SOLIDIFY')
        solid.thickness = .05
        bevel(roof, .008)
        for x in [-3.2, 4.6]:
            cylinder('Rain gutter', (x, 6.2, 3.19), (x, 12.2, 3.19), .055, mats['zinc'])
            cylinder('Downpipe', (x, 6.35, .05), (x, 6.35, 3.19), .035, mats['zinc'])
        for y in [6.2 + i * .48 for i in range(14)]:
            cylinder('Roof seam', (-3.2, y, 3.26), (.7, y, 4.66), .012, mats['coat'], sides=8)
            cylinder('Roof seam', (.7, y, 4.66), (4.6, y, 3.26), .012, mats['coat'], sides=8)


def lighting(hdri):
    world = bpy.data.worlds.new('Poly Haven — Kloppenheim 06 Pure Sky — CC0')
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    environment = nodes.new('ShaderNodeTexEnvironment')
    environment.image = bpy.data.images.load(str(hdri), check_existing=True)
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Rotation'].default_value[2] = math.radians(20)
    coord = nodes.new('ShaderNodeTexCoord')
    links.new(coord.outputs['Generated'], mapping.inputs['Vector'])
    links.new(mapping.outputs['Vector'], environment.inputs['Vector'])
    background = nodes.get('Background')
    background.inputs['Strength'].default_value = .75
    links.new(environment.outputs['Color'], background.inputs['Color'])


def camera(kind):
    data = bpy.data.cameras.new('Eye-height architectural camera')
    obj = bpy.data.objects.new('Camera', data)
    bpy.context.collection.objects.link(obj)
    target = Vector((0, .15, 1.12))
    obj.location = (3.0, -7.6, 1.62) if kind != 'garage' else (2.7, -7.0, 1.62)
    obj.rotation_euler = (target - obj.location).to_track_quat('-Z', 'Y').to_euler()
    data.lens, data.sensor_width = 45, 36
    data.dof.use_dof = True
    data.dof.focus_distance = (target - obj.location).length
    data.dof.aperture_fstop = 5.6
    data.clip_start, data.clip_end = .05, 250
    bpy.context.scene.camera = obj


def positive(value):
    number = int(value)
    if number <= 0:
        raise argparse.ArgumentTypeError('must be positive')
    return number


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--type', choices=['sliding', 'garage', 'swing'], required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--hdri', type=Path, required=True)
    parser.add_argument('--surfaces', type=Path)
    parser.add_argument('--width', type=positive, default=1600)
    parser.add_argument('--height', type=positive, default=1000)
    parser.add_argument('--samples', type=positive, default=192)
    parser.add_argument('--threads', type=positive, default=6)
    parser.add_argument('--seed', type=int, default=20261203)
    parser.add_argument('--save-blend', type=Path)
    parser.add_argument('--validate-only', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if not args.hdri.is_file():
        parser.error(f'HDRI not found: {args.hdri}; see tools/render/README.md')
    if not args.output.parent.is_dir():
        parser.error(f'Output directory does not exist: {args.output.parent}')
    if args.save_blend and not args.save_blend.parent.is_dir():
        parser.error('The --save-blend parent directory must exist')
    started = time.perf_counter()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(args.seed)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.adaptive_threshold = .012
    scene.cycles.adaptive_min_samples = min(32, args.samples)
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.seed = args.seed
    scene.render.use_persistent_data = True
    scene.render.threads_mode, scene.render.threads = 'FIXED', args.threads
    scene.render.resolution_x, scene.render.resolution_y = args.width, args.height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.filepath = str(args.output.resolve())
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .7
    scene.render.fps = 24
    scene.render.film_transparent = False
    mats = materials()
    if args.surfaces:
        surface_detail(mats, args.surfaces.resolve())
    specification = {'sliding': sliding, 'garage': garage, 'swing': swing}[args.type](mats)
    landscape(mats, args.type)
    lighting(args.hdri.resolve())
    camera(args.type)
    bpy.context.view_layer.update()
    for obj in scene.objects:
        assert all(math.isfinite(v) for row in obj.matrix_world for v in row), obj.name
        if obj.type == 'MESH':
            assert all(math.isfinite(v) for vertex in obj.data.vertices for v in vertex.co), obj.name
    if args.type == 'garage':
        graph = bpy.context.evaluated_depsgraph_get()
        for i in range(1, 4):
            for x in [-1.4, -.7, 0, .7, 1.4]:
                hit, _, _, _, obj, _ = scene.ray_cast(graph, Vector((x, -1, .08 + .55 * i)), Vector((0, 1, 0)), distance=1.5)
                assert hit and obj.name.startswith('Inter-section EPDM gasket'), 'Unsealed section joint'
        print('SCENE_CHECK: 15 rays across three section joints hit EPDM seals, not the background.', flush=True)
    built = time.perf_counter()
    if args.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.save_blend.resolve()))
    if not args.validate_only:
        bpy.ops.render.render(write_still=True)
    finished = time.perf_counter()
    stats = {'type': args.type, 'specification': specification, 'blender': bpy.app.version_string,
             'device': 'CPU', 'threads': args.threads, 'resolution': [args.width, args.height],
             'samples_max': args.samples, 'adaptive_threshold': scene.cycles.adaptive_threshold,
             'denoiser': scene.cycles.denoiser, 'seed': args.seed,
             'hdri': str(args.hdri.resolve()), 'view_transform': scene.view_settings.view_transform,
             'surfaces': str(args.surfaces.resolve()) if args.surfaces else None,
             'lens_mm': scene.camera.data.lens, 'eye_height_m': scene.camera.location.z,
             'objects': len(scene.objects), 'build_seconds': round(built - started, 3),
             'render_seconds': round(finished - built, 3), 'total_seconds': round(finished - started, 3),
             'output': str(args.output.resolve()),
             'bytes': args.output.stat().st_size if args.output.exists() and not args.validate_only else None}
    args.output.with_suffix('.json').write_text(json.dumps(stats, indent=2) + '\n')
    print('RENDER_RESULT ' + json.dumps(stats), flush=True)


if __name__ == '__main__':
    main()
