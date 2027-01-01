// cardFx.js: her captchalogue cards on the board and in the air (sim/sylladex.js). The art is the Switch game's red XOR
// card with the item's initials on its face, as its floor items are drawn (switch/map/mapFloorItems.js). One that lies
// there stands up over its place and turns, under a spike of light; one she can take now is gold. One in her hands is a
// little smaller, between her fingers. `shared`: the pools of effects.js.
import * as THREE from '../vendor/three.module.js';
import { SYLLADEX_PALETTES } from '../../switch/map/sylladex/modi.js';
import { cardNear, itemName } from '../sim/sylladex.js';

const ART = new URL('../../switch/images/sylladex/cards/card-xor.png', import.meta.url).href;
const INK = SYLLADEX_PALETTES.xor, FACE = { x: 0.089, y: 0.097, w: 0.686, h: 0.762 };   // the white box on the art
const W = 0.31, H = W * (412 / 325), PX = 130;   // m, and the width of its texture
const FLOAT = 0.42;      // m from the floor to the middle of a card
const SPIN = 1.7, FLY_SPIN = 26, FLUTTER = 5;    // rad/s: lying, thrown, falling
const HELD = 0.84, GRIP = 0.13, HELD_KEY = 1e6;   // a card in her hand: its size, m past the wrist, and where its keys begin (past any card's id)
const LIGHTS = 32, PINK = 0xff5a86, GOLD = 0xffd23f;
const wild = (n) => (Math.random() - 0.5) * 2 * n;

// Two letters for a card, as the Switch game writes them on the floor items.
export function initials(name) {
  const words = name.split(/[\s-]+/).filter((w) => w && !['the', 'of'].includes(w.toLowerCase()));
  return words.slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
}

// Front and back in one shape, so the letters are the right way round from both sides.
function cardGeometry() {
  const x = W / 2, y = H / 2, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-x, -y, 0.004, x, -y, 0.004, x, y, 0.004, -x, y, 0.004, x, -y, -0.004, -x, -y, -0.004, -x, y, -0.004, x, y, -0.004], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return g;
}

export function createCardFx(scene, shared) {
  const geo = cardGeometry(), looks = new Map();
  let art = null;
  const image = new Image();
  image.onload = () => { art = image; for (const look of looks.values()) paint(look); };
  image.src = ART;

  function paint(look) {
    const { ctx, w, h } = look;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    if (art) ctx.drawImage(art, 0, 0, w, h);
    else {
      ctx.fillStyle = INK.frame; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(FACE.x * w, FACE.y * h, FACE.w * w, FACE.h * h);
    }
    ctx.fillStyle = INK.shade;
    ctx.font = `${look.text.length > 1 ? 38 : 48}px "Press Start 2P", "Courier New", monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(look.text, (FACE.x + FACE.w / 2) * w + 2, (FACE.y + FACE.h / 2) * h + 2);
    look.map.needsUpdate = true;
  }

  // One picture for each item, made when it is first seen.
  function lookOf(item) {
    let look = looks.get(item);
    if (look) return look;
    const canvas = document.createElement('canvas');
    canvas.width = PX; canvas.height = Math.round(PX * (412 / 325));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    look = { ctx: canvas.getContext('2d'), w: canvas.width, h: canvas.height, text: initials(itemName(item)), map, mat: new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 }) };
    looks.set(item, look);
    paint(look);
    return look;
  }

  // The light over a card, one instanced mesh for all of them. Not additive: that turns white on the white squares.
  const light = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.045, 1.5, 5).translate(0, 0.75, 0),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }), LIGHTS
  );
  light.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  light.setColorAt(0, new THREE.Color(PINK));
  light.frustumCulled = false;
  light.count = 0;
  light.visible = false;   // drawn only while a card lies on the floor
  scene.add(light);

  // One hidden card at creation, with a texture set up as a card's own is, so the first card shown does not
  // have to build its material in the middle of the fight (warmUp draws it once before the first picture).
  const standTex = new THREE.CanvasTexture(document.createElement('canvas'));
  standTex.colorSpace = THREE.SRGBColorSpace;
  standTex.magFilter = THREE.NearestFilter;
  const stand = { mesh: new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: standTex, alphaTest: 0.5 })), seen: 0, turn: 0 };
  stand.mesh.visible = false;
  scene.add(stand.mesh);

  const shown = new Map(), free = [stand];   // card id (a flying one: minus its shot's id) -> { mesh, seen, turn }
  const m = new THREE.Matrix4(), tint = new THREE.Color(), palm = new THREE.Vector3(), elbow = new THREE.Vector3();
  let frame = 0, clock = 0;

  function meshFor(key, item) {
    let s = shown.get(key);
    if (!s) {
      s = free.pop();
      if (!s) { s = { mesh: new THREE.Mesh(geo, null), seen: 0, turn: 0 }; scene.add(s.mesh); }
      s.turn = key;
      s.mesh.material = lookOf(item).mat;
      s.mesh.rotation.set(0, 0, 0);
      s.mesh.visible = true;
      shown.set(key, s);
    }
    s.seen = frame;
    return s;
  }

  function release(key, s) { s.mesh.visible = false; shown.delete(key); free.push(s); }

  // The first card in her left hand, the second in her right one. It points on from the forearm, its face to the camera.
  function holdCards(world, bones, camera) {
    world.sylladex.deck.hand.forEach((card, i) => {
      const side = i ? 'R' : 'L', hand = bones[`hand.${side}`], arm = bones[`foreArm.${side}`];
      if (!hand || !arm) return;
      const { mesh } = meshFor(HELD_KEY + card.uid, card.item);
      hand.getWorldPosition(palm);
      elbow.subVectors(palm, arm.getWorldPosition(elbow)).normalize();
      mesh.position.copy(palm).addScaledVector(elbow, GRIP);
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(i ? -0.25 : 0.25);
      mesh.scale.setScalar(HELD);
    });
  }

  function update(dt, world, bones, camera) {
    frame++;
    clock += dt;
    const near = (world.motif && (world.motif.armed || world.motif.ending)) || world.player.state === 'dead' ? null : cardNear(world);
    let lights = 0;
    for (const c of world.sylladex.cards) {
      const s = meshFor(c.id, c.item), mesh = s.mesh, take = c === near;
      s.turn += dt * (c.landed ? SPIN : FLUTTER);
      mesh.position.set(c.pos.x, c.pos.y + FLOAT + (c.landed ? Math.sin(clock * 2.2 + c.id) * 0.06 : 0), c.pos.z);
      if (c.landed) mesh.rotation.set(0, s.turn, 0.1);
      else mesh.rotation.set(Math.sin(s.turn) * 1.1, s.turn * 0.4, Math.cos(s.turn * 0.7) * 0.8);
      mesh.scale.setScalar(take ? 1.25 : 1);
      if (!c.landed || lights >= LIGHTS) continue;
      m.makeScale(1, 1 + 0.12 * Math.sin(clock * 4 + c.id), 1).setPosition(c.pos.x, c.pos.y + FLOAT + H / 2 + 0.12, c.pos.z);
      light.setMatrixAt(lights, m);
      light.setColorAt(lights++, tint.set(take ? GOLD : PINK));
    }
    light.count = lights;
    light.visible = lights > 0;
    if (lights) { light.instanceMatrix.needsUpdate = true; light.instanceColor.needsUpdate = true; }
    for (const pr of world.projectiles) {
      if (!pr.item) continue;
      const s = meshFor(-pr.id, pr.item);
      s.turn += dt * FLY_SPIN;
      s.mesh.position.set(pr.pos.x, pr.pos.y, pr.pos.z);
      s.mesh.rotation.set(Math.PI / 2 - 0.25, 0, s.turn);   // flat and spinning, as a card is thrown
      s.mesh.scale.setScalar(1);
      if (dt > 0) shared.spark(pr.pos.x, pr.pos.y, pr.pos.z, wild(0.6), wild(0.6), wild(0.6), 0.3, PINK);
    }
    if (bones && !world.player.staged) holdCards(world, bones, camera);
    for (const [key, s] of shown) if (s.seen !== frame) release(key, s);
  }

  const puff = (p, n, color, out) => { for (let i = 0; i < n; i++) shared.spark(p.x, p.y + FLOAT, p.z, wild(out), Math.random() * out, wild(out), 0.5, color); };
  function handle(events, world) {
    for (const e of events) {
      if (e.type === 'cardLand') { puff(e.pos, 6, PINK, 2); shared.dust(e.pos.x, e.pos.y + 0.1, e.pos.z, wild(1), 0.6, wild(1), 0.6, 0xd8d0c4); }
      else if (e.type === 'cardTaken') puff(e.pos, 10, GOLD, 3);
      else if (e.type === 'sylladexJam') {
        const p = world.player.pos;
        puff(p, 40, PINK, 9);
        shared.star({ x: p.x, y: p.y + 1.2, z: p.z }, PINK, 2.6, { time: 0.25 });
        shared.shock({ x: p.x, y: p.y, z: p.z }, 3.6);
      }
    }
  }

  function reset() {
    for (const [key, s] of shown) release(key, s);
    light.count = 0;
    light.visible = false;
  }

  return { update, handle, reset };
}
