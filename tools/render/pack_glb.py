"""Pack Blender's separate glTF with local JPEG/PNG images into a compact GLB."""
import copy
import json
import math
import struct


def pack(document, binary):
    document = copy.deepcopy(document)
    output = bytearray()
    quantized = False
    attributes = {index: name for mesh in document.get('meshes', []) for primitive in mesh['primitives']
                  for name, index in primitive['attributes'].items()}
    for index, view in enumerate(document.get('bufferViews', [])):
        if view.get('buffer', 0) != 0:
            raise ValueError('Only one local geometry buffer is supported')
        start, length = view.get('byteOffset', 0), view['byteLength']
        if start < 0 or start + length > len(binary):
            raise ValueError('Buffer view outside geometry buffer')
        data = binary[start:start + length]
        accessors = [(i, a) for i, a in enumerate(document.get('accessors', [])) if a.get('bufferView') == index]
        if len(accessors) == 1 and not view.get('byteStride'):
            i, accessor = accessors[0]
            name = attributes.get(i)
            if name in ('NORMAL', 'TEXCOORD_0', 'TEXCOORD_1') and accessor['componentType'] == 5126 and not accessor.get('byteOffset'):
                count = accessor['count']
                components = 3 if name == 'NORMAL' else 2
                values = struct.unpack('<' + 'f' * (count * components), data)
                if not all(math.isfinite(value) for value in values):
                    raise ValueError('Nonfinite vertex attribute')
                if name == 'NORMAL':
                    data = b''.join(struct.pack('<bbbx', *(round(max(-1, min(1, v)) * 127) for v in values[n:n + 3]))
                                    for n in range(0, len(values), 3))
                    accessor['componentType'] = 5120
                elif min(values, default=0) >= 0 and max(values, default=0) <= 1:
                    data = struct.pack('<' + 'H' * len(values), *(round(v * 65535) for v in values))
                    accessor['componentType'] = 5123
                elif min(values, default=0) >= -1 and max(values, default=0) <= 1:
                    data = struct.pack('<' + 'h' * len(values), *(round(v * 32767) for v in values))
                    accessor['componentType'] = 5122
                if accessor['componentType'] != 5126:
                    accessor['normalized'] = True
                    accessor.pop('min', None)
                    accessor.pop('max', None)
                    view['byteStride'] = 4
                    quantized = True
        output.extend(b'\0' * (-len(output) % 4))
        view['byteOffset'], view['byteLength'] = len(output), len(data)
        output.extend(data)
    output.extend(b'\0' * (-len(output) % 4))
    document['buffers'] = [{'byteLength': len(output)}]
    if quantized:
        for key in ('extensionsUsed', 'extensionsRequired'):
            document[key] = list(dict.fromkeys(document.get(key, []) + ['KHR_mesh_quantization']))
    encoded = json.dumps(document, separators=(',', ':')).encode()
    encoded += b' ' * (-len(encoded) % 4)
    length = 12 + 8 + len(encoded) + 8 + len(output)
    return struct.pack('<4sII', b'glTF', 2, length) + struct.pack('<I4s', len(encoded), b'JSON') + encoded + struct.pack('<I4s', len(output), b'BIN\0') + output
