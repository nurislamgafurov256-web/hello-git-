import * as THREE from '../vendor/three.module.min.js';
import { mergeStaticMeshes } from './garage-rendering.js';

export function architecturalDetails(building, maps) {
  const group = new THREE.Group();
  group.name = 'Architectural finishing';
  building.add(group);
  const zinc = new THREE.MeshStandardMaterial({
    color: '#525b5d',
    metalness: 0.72,
    roughness: 0.36,
  });
  const soffit = new THREE.MeshStandardMaterial({
    color: '#8c8779',
    roughness: 0.76,
    normalMap: maps.woodNormal,
    normalScale: new THREE.Vector2(0.12, 0.12),
  });
  function mesh(geometry, material) {
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = object.receiveShadow = true;
    group.add(object);
    return object;
  }
  for (const side of [-1, 1]) {
    const points = [
      [side * 4.82, 0.14, 0.37],
      [side * 4.82, 0.25, 0.17],
      [side * 4.82, 3.95, 0.17],
      [side * 4.95, 4.17, 0.17],
      [side * 5.12, 4.24, 0.17],
    ];
    const pipe = mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        48,
        0.055,
        12,
        false,
      ),
      zinc,
    );
    pipe.name = 'Round zinc downpipe';
    for (const y of [0.8, 2.4, 3.8]) {
      const collar = mesh(new THREE.TorusGeometry(0.058, 0.008, 6, 16), zinc);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(side * 4.82, y, 0.17);
    }
    const lip = mesh(
      new THREE.TubeGeometry(
        new THREE.LineCurve3(
          new THREE.Vector3(0, 5.04, 0.44),
          new THREE.Vector3(side * 5.12, 4.29, 0.44),
        ),
        32,
        0.014,
        8,
        false,
      ),
      zinc,
    );
    lip.name = 'Rolled fascia edge';
  }
  for (let x = -4.95; x < 5.1; x += 0.3) {
    const board = mesh(new THREE.BoxGeometry(0.292, 0.018, 0.42), soffit);
    board.name = 'Recessed soffit board';
    board.position.set(x, 4.24 + 0.75 * (1 - Math.abs(x) / 5.12), 0.15);
    board.rotation.z = (x < 0 ? 1 : -1) * Math.atan2(0.75, 5.12);
  }
  mergeStaticMeshes(group);
}
