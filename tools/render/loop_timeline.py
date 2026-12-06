"""Shared six-second timeline and crash-safe frame validation (ordinary Python)."""

import math
import struct
import zlib
from pathlib import Path

FPS = 24
OPEN_STEPS = 54
CLOSED_HOLD = 12
OPEN_HOLD = 24


def motor_ease(progress):
    if not 0 <= progress <= 1:
        raise ValueError('progress must be in [0, 1]')
    ramp = .18
    def start(t):
        return .5 * (t - ramp / math.pi * math.sin(math.pi * t / ramp)) / (1 - ramp)
    if progress < ramp:
        return start(progress)
    if progress > 1 - ramp:
        return 1 - start(1 - progress)
    return (progress - ramp / 2) / (1 - ramp)


def sectional_pose(distance):
    """Track arclength -> y, z, x rotation; metres/radians, behind the lintel."""
    y, turn, radius = .57, 2.30, .30
    if distance <= turn:
        return y, distance, 0.0
    arc = radius * math.pi / 2
    if distance < turn + arc:
        angle = (distance - turn) / radius
        return y + radius * (1 - math.cos(angle)), turn + radius * math.sin(angle), -angle
    return y + radius + distance - turn - arc, turn + radius, -math.pi / 2


def loop_indices():
    return [0] * CLOSED_HOLD + list(range(1, OPEN_STEPS + 1)) + [OPEN_STEPS] * OPEN_HOLD + list(range(OPEN_STEPS - 1, -1, -1))


def sectional_panels(progress):
    lower = .08 + 2.8 * progress
    panels = []
    for _ in range(4):
        ay, az, _ = sectional_pose(lower)
        lo, hi = lower, lower + .9
        for _ in range(40):
            mid = (lo + hi) / 2
            by, bz, _ = sectional_pose(mid)
            if math.hypot(by-ay, bz-az) < .55:
                lo = mid
            else:
                hi = mid
        by, bz, _ = sectional_pose(hi)
        panels.append(((ay+by)/2, (az+bz)/2, -math.atan2(by-ay, bz-az)))
        lower = hi
    return panels


def valid_png(path, width, height):
    try:
        data = Path(path).read_bytes()
        if data[:8] != b'\x89PNG\r\n\x1a\n':
            return False
        offset, header, image = 8, False, False
        while offset + 12 <= len(data):
            length = struct.unpack('>I', data[offset:offset + 4])[0]
            end = offset + 12 + length
            if end > len(data):
                return False
            kind, payload = data[offset + 4:offset + 8], data[offset + 8:end - 4]
            if zlib.crc32(kind + payload) & 0xffffffff != struct.unpack('>I', data[end - 4:end])[0]:
                return False
            if kind == b'IHDR':
                if header or length != 13 or struct.unpack('>II', payload[:8]) != (width, height):
                    return False
                header = True
            elif kind == b'IDAT':
                image = True
            elif kind == b'IEND':
                return header and image and length == 0 and end == len(data)
            offset = end
        return False
    except (OSError, ValueError, struct.error):
        return False
