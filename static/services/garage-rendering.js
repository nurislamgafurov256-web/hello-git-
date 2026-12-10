import * as THREE from '../vendor/three.module.min.js';
import { EffectComposer } from '../vendor/EffectComposer.js';
import { RenderPass } from '../vendor/RenderPass.js';
import { SSAOPass } from '../vendor/SSAOPass.js';
import { OutputPass } from '../vendor/OutputPass.js';

export function garageRendering(renderer, scene, camera) {
  let composer, ao;
  function create() {
    composer = new EffectComposer(renderer);
    composer.renderTarget1.samples = composer.renderTarget2.samples = 4;
    composer.addPass(new RenderPass(scene, camera));
    ao = new SSAOPass(scene, camera, 1, 1, 16);
    ao.kernelRadius = 0.15;
    ao.minDistance = 0.001;
    ao.maxDistance = 0.08;
    composer.addPass(ao);
    composer.addPass(new OutputPass());
  }
  function dispose() {
    composer?.passes.forEach((pass) => pass.dispose());
    composer?.dispose();
    composer = ao = null;
  }
  return {
    resize(width, height) {
      const mobile = matchMedia('(max-width: 768px)').matches;
      if (mobile && composer) dispose();
      else if (!mobile && !composer) create();
      composer?.setSize(width, height);
      if (ao) ao.setSize(Math.ceil(width * 0.75), Math.ceil(height * 0.75));
    },
    render() {
      if (composer) composer.render();
      else renderer.render(scene, camera);
    },
    get quality() {
      return composer ? 'ambient-occlusion' : 'light';
    },
    dispose,
  };
}

export async function doorMaps(renderer) {
  const loader = new THREE.TextureLoader();
  const paths = {
    oak: 'oak_color.jpg',
    woodNormal: 'wood_table_001_normal.jpg',
    powder: 'powder_normal.jpg',
  };
  const maps = {};
  const results = await Promise.allSettled(
    Object.entries(paths).map(async ([key, path]) => {
      const texture = await loader.loadAsync('/static/models/' + path);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (key === 'oak') texture.colorSpace = THREE.SRGBColorSpace;
      if (key === 'powder') texture.repeat.set(40, 12);
      maps[key] = texture;
    }),
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (failure) {
    Object.values(maps).forEach((texture) => texture.dispose());
    throw failure.reason;
  }
  return maps;
}

export function fitSunShadow(light, building) {
  light.shadow.updateMatrices(light);
  const bounds = new THREE.Box3().setFromObject(building);
  const view = light.shadow.camera.matrixWorldInverse;
  const fitted = new THREE.Box3();
  for (const x of [bounds.min.x, bounds.max.x])
    for (const y of [bounds.min.y, bounds.max.y])
      for (const z of [bounds.min.z, bounds.max.z])
        fitted.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(view));
  Object.assign(light.shadow.camera, {
    left: fitted.min.x - 0.3,
    right: fitted.max.x + 0.3,
    bottom: fitted.min.y - 0.3,
    top: fitted.max.y + 0.3,
    near: Math.max(0.1, -fitted.max.z - 1),
    far: -fitted.min.z + 1,
  });
  light.shadow.camera.updateProjectionMatrix();
}
