const main = document.getElementById('main');
const app = document.getElementById('app');
function routeHeading() {
  return main.querySelector('#banner:not([hidden]) .slide.on .h1, #app h1') || main;
}
function focusHeading(heading = routeHeading(), preventScroll = false) {
  heading.tabIndex = -1;
  heading.focus({ preventScroll });
}

export const layer = document.getElementById('layer');
const clickHandlers = [];
export function onClick(priority, handler) {
  clickHandlers.push({ priority, handler });
  clickHandlers.sort((a, b) => a.priority - b.priority);
}
export function init() {
  document.addEventListener('click', (event) => {
    for (const { handler } of clickHandlers) if (handler(event)) break;
  });
}
export { main, app, routeHeading, focusHeading };
