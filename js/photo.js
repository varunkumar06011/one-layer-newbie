/* Offscreen "camera": renders a finished tee to a small JPEG for the bag and order slip. */
import { Shirt, createStage, frame } from './shirt3d.js';

let rig;

function setup() {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:-9999px;top:0;width:400px;height:450px';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const shirt = new Shirt('oversized');
  const stage = createStage(canvas, { preserve: true, fit: (cam, a) => frame(cam, a, 3.5, 3.1, -0.02) });
  stage.scene.add(shirt.group);
  return { canvas, shirt, stage };
}

/* prints: { front?: print, back?: print }. Both sides are shown next to each other. */
export function makePhoto({ style, colour, prints }) {
  rig ||= setup();
  const { shirt, stage } = rig;
  shirt.setStyle(style);
  shirt.setColour(colour);
  shirt.setPrint('front', prints.front || null);
  shirt.setPrint('back', prints.back || null);

  const sides = prints.back ? (prints.front ? ['front', 'back'] : ['back']) : ['front'];
  const out = document.createElement('canvas');
  out.width = 440;
  out.height = 500;
  const g = out.getContext('2d');
  g.fillStyle = '#e2dfd6';
  g.fillRect(0, 0, out.width, out.height);
  sides.forEach((side, k) => {
    shirt.group.rotation.y = side === 'back' ? Math.PI : 0;
    stage.render();
    const src = stage.renderer.domElement;
    const w = out.width / sides.length;
    const h = (w / src.width) * src.height;
    g.drawImage(src, k * w, (out.height - h) / 2, w, h);
  });
  return out.toDataURL('image/jpeg', 0.86);
}
