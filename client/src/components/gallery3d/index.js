// Public entry of the 3D gallery: pages import GalleryScene and useCanRender3D from here.
// GalleryScene is the lazy wrapper, so three.js is only downloaded when a room opens.
export { default as GalleryScene } from './LazyGalleryScene.jsx';
export { useCanRender3D } from './hooks/useCanRender3D.js';
