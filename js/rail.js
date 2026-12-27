/* The hero: a clothing rail you can flip through. The chosen tee turns to face you. */
import * as T from '../assets/vendor/three.min.js';
import { Shirt, makeHanger, createStage, frame, loadImage } from './shirt3d.js';
import { PRODUCTS, STYLES } from './catalog.js';
import { $, rupees, shot, art, colourOf, colourFor } from './util.js';

const RAIL_Y = 1.67;

export function createRail({ style, colour, onOpen }) {
  const section = $('.rail');
  const canvas = $('#railCanvas');
  const count = PRODUCTS.length;
  let pos = 2, target = 2, current = -1, styleId = style, colourId = colour, wanted = 0;
  let stage = null, flatImg = null, sideGap = 2.1, lastInput = 0;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hexFor = (p) => colourOf(colourFor(p.id, colourId)).hex;
  const ticks = $('#railTicks');
  ticks.innerHTML = PRODUCTS.map((p, i) => `<button type="button" data-i="${i}" aria-label="${p.name.replace(/"/g, '')}"></button>`).join('');

  const go = (i, user = true) => {
    target = Math.min(count - 1, Math.max(0, i));
    if (user) lastInput = performance.now();
    label(Math.round(target));
  };

  function label(i) {
    if (i === current) return;
    current = i;
    const p = PRODUCTS[i];
    document.documentElement.style.setProperty('--accent', p.ink);
    section.style.setProperty('--wall', p.wall);
    $('#railCode').textContent = `${p.code} · ${i + 1} of ${count}`;
    $('#railName').textContent = p.name;
    $('#railLine').textContent = p.line;
    $('#railPrice').textContent = rupees(STYLES[styleId].price);
    $('#railOpen').href = `#/p/${p.id}`;
    ticks.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    $('#railPrev').disabled = i === 0;
    $('#railNext').disabled = i === count - 1;
    if (flatImg) { flatImg.src = shot(p.id, styleId, colourFor(p.id, colourId)); flatImg.alt = `${p.name} on the ${STYLES[styleId].label}`; }
  }

  $('#railPrev').onclick = () => go(Math.round(target) - 1);
  $('#railNext').onclick = () => go(Math.round(target) + 1);
  ticks.onclick = (e) => { const b = e.target.closest('button'); if (b) go(Number(b.dataset.i)); };
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(Math.round(target) - 1);
    if (e.key === 'ArrowRight') go(Math.round(target) + 1);
    if (e.key === 'Enter') onOpen(PRODUCTS[current].id);
  });
  label(2);

  const shirts = [];
  try {
    stage = createStage(canvas, {
      fit: (camera, aspect) => {
        frame(camera, aspect, aspect < 1 ? 3.45 : 3.7, 3.7, 0.04);
        const halfW = camera.position.z * Math.tan((camera.fov * Math.PI) / 360) * aspect;
        sideGap = Math.min(2.25, Math.max(1.86, halfW - 0.2));
      },
      onFrame: update,
    });

    const steel = new T.MeshStandardMaterial({ color: '#2a2c33', roughness: 0.35, metalness: 0.6 });
    const bar = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 40, 16), steel);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = RAIL_Y;
    stage.scene.add(bar);

    PRODUCTS.forEach((p, i) => {
      const shirt = new Shirt(styleId, hexFor(p), 0.036);
      const pivot = new T.Group(); // hangs from the rail, so it swings from there
      pivot.position.y = RAIL_Y;
      shirt.group.position.y = -RAIL_Y;
      const hanger = makeHanger();
      hanger.position.y = -RAIL_Y;
      pivot.add(shirt.group, hanger);
      pivot.userData.index = i;
      stage.scene.add(pivot);
      shirts.push({ shirt, pivot, swing: 0, speed: 0 });
    });
    dye();
    stage.start();
  } catch (err) {
    console.warn('3D unavailable, showing photos instead', err);
    stage = null;
    section.classList.add('flat');
    flatImg = document.createElement('img');
    $('.rail-stage').append(flatImg);
    current = -1;
    label(2);
    flatImg.onclick = () => onOpen(PRODUCTS[current].id);
  }

  /* Shirt colour and matching prints change in one go, once the artwork is in. */
  async function dye() {
    const colour = colourId, ticket = ++wanted;
    const images = await Promise.all(PRODUCTS.map((p) => loadImage(art(p.id, colourFor(p.id, colour))).catch(() => null)));
    if (ticket !== wanted) return;
    shirts.forEach((s, i) => {
      s.shirt.setColour(hexFor(PRODUCTS[i]));
      if (images[i]) s.shirt.setPrint('back', { image: images[i], width: PRODUCTS[i].width });
    });
  }

  let lastPos = pos;
  function update(dt, time) {
    // drift along the rail until someone touches it
    if (!still && !drag && lastInput === 0 && time - (update.turned || (update.turned = time)) > 4.2) {
      update.turned = time;
      update.dir = target >= count - 1 ? -1 : target <= 0 ? 1 : update.dir || 1;
      go(Math.round(target) + update.dir, false);
    }
    if (!drag) pos += (target - pos) * Math.min(1, dt * 7);
    const velocity = (pos - lastPos) / Math.max(dt, 1e-3);
    lastPos = pos;

    shirts.forEach((s, i) => {
      const d = i - pos;
      const sign = Math.sign(d);
      const a = Math.min(1, Math.abs(d));
      const e = a * a * (3 - 2 * a);
      s.pivot.position.x = sign * (sideGap * e + Math.max(0, Math.abs(d) - 1) * 0.64);
      s.pivot.position.z = 0.35 - e * 0.85;
      // damped pendulum, pushed by how fast the rail is moving
      s.speed += (-22 * s.swing - 3.2 * s.speed + Math.max(-6, Math.min(6, velocity)) * 0.9) * dt;
      s.swing += s.speed * dt;
      s.pivot.rotation.z = still ? 0 : s.swing * 0.35;
      s.pivot.rotation.y = Math.PI - sign * e * 1.24 + // backs out: that is where the print is
         (still ? 0 : (1 - e) * Math.sin(time * 0.8) * 0.13 + s.swing * 0.2);
      s.pivot.visible = Math.abs(d) < 7.5;
    });
  }

  /* drag to flip, tap to open */
  let drag = null;
  const ray = new T.Raycaster();
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, from: pos, moved: false, t: performance.now() };
    lastInput = performance.now();
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (!drag.moved) return;
    const step = Math.min(canvas.clientWidth * 0.36, 260);
    pos = Math.min(count - 0.7, Math.max(-0.3, drag.from - dx / step));
    target = pos;
    label(Math.min(count - 1, Math.max(0, Math.round(pos))));
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const { from, moved, t } = drag;
    drag = null;
    if (moved) {
      const quick = performance.now() - t < 250;
      let to = Math.round(pos);
      if (quick && to === Math.round(from)) to += Math.sign(pos - from);
      go(to);
      return;
    }
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), stage.camera);
    const hit = ray.intersectObjects(shirts.map((s) => s.pivot), true)[0];
    if (!hit) return;
    let o = hit.object;
    while (o && o.userData.index === undefined) o = o.parent;
    if (!o) return;
    if (o.userData.index === Math.round(target)) onOpen(PRODUCTS[o.userData.index].id);
    else go(o.userData.index);
  });
  canvas.addEventListener('pointercancel', () => { drag = null; go(Math.round(pos)); });

  return {
    setStyle(id) {
      styleId = id;
      shirts.forEach((s) => s.shirt.setStyle(id));
      const i = current;
      current = -1;
      label(i);
    },
    setColour(id) {
      colourId = id;
      if (stage) dye();
      const i = current;
      current = -1;
      label(i);
    },
    show(on) {
      if (on) stage?.start(); else stage?.stop();
    },
  };
}
