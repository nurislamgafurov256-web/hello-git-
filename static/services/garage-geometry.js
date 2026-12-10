import * as THREE from '../vendor/three.module.min.js';

export function removeCoplanarFaces(geometry) {
  const position = geometry.attributes.position;
  if (!position || !position.count) return geometry;
  if (position.itemSize !== 3) throw new Error('Expected triangle positions');
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  if (source.attributes.position.count % 3) throw new Error('Expected complete triangles');
  const attributes = Object.entries(source.attributes);
  const offset = attributes
    .slice(
      0,
      attributes.findIndex(([name]) => name === 'position'),
    )
    .reduce((sum, [, attribute]) => sum + attribute.itemSize, 0);
  const buckets = new Map(),
    output = [];
  let removed = false;
  const area = (poly, axes) =>
    Math.abs(
      poly.reduce((sum, a, i) => {
        const b = poly[(i + 1) % poly.length];
        return (
          sum +
          a[offset + axes[0]] * b[offset + axes[1]] -
          b[offset + axes[0]] * a[offset + axes[1]]
        );
      }, 0),
    ) / 2;
  function clip(poly, a, b, axes, sign) {
    const side = (p) =>
      sign *
      ((b[offset + axes[0]] - a[offset + axes[0]]) * (p[offset + axes[1]] - a[offset + axes[1]]) -
        (b[offset + axes[1]] - a[offset + axes[1]]) * (p[offset + axes[0]] - a[offset + axes[0]]));
    const result = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i],
        q = poly[(i + 1) % poly.length],
        dp = side(p),
        dq = side(q);
      if (dp >= 0) result.push(p);
      if (dp >= 0 !== dq >= 0)
        result.push(p.map((value, j) => value + ((q[j] - value) * dp) / (dp - dq)));
    }
    return result;
  }
  for (let i = 0; i < source.attributes.position.count; i += 3) {
    const vertices = [0, 1, 2].map((j) =>
      attributes.flatMap(([, a]) =>
        Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i + j, k)),
      ),
    );
    if (vertices.some((v) => v.some((x) => !Number.isFinite(x))))
      throw new Error('Nonfinite triangle');
    const points = vertices.map((v) => new THREE.Vector3(...v.slice(offset, offset + 3)));
    const normal = points[1]
      .clone()
      .sub(points[0])
      .cross(points[2].clone().sub(points[0]))
      .normalize();
    const axis = [normal.x, normal.y, normal.z].findIndex((v) => Math.abs(v) > 0.999999);
    if (axis < 0) {
      output.push(...vertices);
      continue;
    }
    const axes = [0, 1, 2].filter((v) => v !== axis);
    const key = [
      axis,
      Math.sign(normal.getComponent(axis)),
      points[0].getComponent(axis).toFixed(5),
    ].join(':');
    if (!buckets.has(key)) buckets.set(key, { axes, triangles: [] });
    buckets.get(key).triangles.push(vertices);
  }
  for (const { axes, triangles } of buckets.values()) {
    const kept = [];
    triangles.sort((a, b) => area(b, axes) - area(a, axes));
    for (const triangle of triangles) {
      let fragments = [triangle];
      for (const cutter of kept) {
        const orientation = Math.sign(
          (cutter[1][offset + axes[0]] - cutter[0][offset + axes[0]]) *
            (cutter[2][offset + axes[1]] - cutter[0][offset + axes[1]]) -
            (cutter[1][offset + axes[1]] - cutter[0][offset + axes[1]]) *
              (cutter[2][offset + axes[0]] - cutter[0][offset + axes[0]]),
        );
        fragments = fragments.flatMap((poly) => {
          let inside = poly;
          const outside = [];
          for (let edge = 0; edge < 3 && inside.length >= 3; edge++) {
            const a = cutter[edge],
              b = cutter[(edge + 1) % 3];
            const part = clip(inside, a, b, axes, -orientation);
            if (part.length >= 3 && area(part, axes) > 1e-9) outside.push(part);
            inside = clip(inside, a, b, axes, orientation);
          }
          if (inside.length < 3 || area(inside, axes) < 1e-9) return [poly];
          removed = true;
          return outside;
        });
        if (!fragments.length) break;
      }
      if (fragments.length) kept.push(triangle);
      for (const poly of fragments)
        for (let i = 1; i < poly.length - 1; i++) output.push(poly[0], poly[i], poly[i + 1]);
    }
  }
  if (source !== geometry) source.dispose();
  if (!removed) return geometry;
  const result = new THREE.BufferGeometry();
  let component = 0;
  for (const [name, attribute] of attributes) {
    result.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        output.flatMap((v) => v.slice(component, component + attribute.itemSize)),
        attribute.itemSize,
      ),
    );
    component += attribute.itemSize;
  }
  result.computeBoundingBox();
  result.computeBoundingSphere();
  return result;
}
