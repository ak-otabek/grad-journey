import { Color } from './assets/three.module.js';

export function renderCampusCutout(scene, renderer, { photo, venue, sky, fallback }, draw) {
  const fog = scene.fog;
  const clear = renderer.getClearColor(new Color());
  const opacity = renderer.getClearAlpha();
  const visibility = [photo.visible, venue.visible, sky.visible, fallback.visible];
  try {
    photo.visible = true;
    venue.visible = sky.visible = fallback.visible = false;
    scene.fog = null;
    renderer.setClearColor(0x000000, 0);
    draw();
  } finally {
    [photo.visible, venue.visible, sky.visible, fallback.visible] = visibility;
    scene.fog = fog;
    renderer.setClearColor(clear, opacity);
  }
}
