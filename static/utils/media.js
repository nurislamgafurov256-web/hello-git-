export const motionMedia = matchMedia('(prefers-reduced-motion: reduce)');
export const mobileVideo = matchMedia('(max-width: 768px)');
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
export function accepts3d() {
  return !motionMedia.matches && !navigator.connection?.saveData && !(navigator.deviceMemory < 2);
}
export function allowsHeroVideo() {
  return (
    !motionMedia.matches &&
    !navigator.connection?.saveData &&
    !['slow-2g', '2g'].includes(navigator.connection?.effectiveType)
  );
}
