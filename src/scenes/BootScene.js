function bakeBackgroundKey(scene, sourceKey, targetKey, options = {}) {
  if (!scene.textures.exists(sourceKey)) return false;
  const sourceImg = scene.textures.get(sourceKey).getSourceImage();
  if (!sourceImg || !sourceImg.width || !sourceImg.height) return false;

  const w = sourceImg.width;
  const h = sourceImg.height;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  ctx.drawImage(sourceImg, 0, 0);

  let imageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch (err) {
    console.warn(`[BootScene] Cannot read pixels for "${sourceKey}" (canvas tainted). Falling back to raw JPG.`);
    return false;
  }

  const data = imageData.data;

  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  let keyR = 0, keyG = 0, keyB = 0;
  for (const [cx, cy] of corners) {
    const idx = (cy * w + cx) * 4;
    keyR += data[idx];
    keyG += data[idx + 1];
    keyB += data[idx + 2];
  }
  keyR /= 4; keyG /= 4; keyB /= 4;

  const threshold = options.threshold ?? 70;
  const feather = options.feather ?? 35;
  const maxDist = threshold + feather;

  const visited = new Uint8Array(w * h);
  const stack = [];

  const tryPush = (x, y) => {
    const p = y * w + x;
    if (visited[p]) return;
    const i = p * 4;
    const dr = data[i] - keyR;
    const dg = data[i + 1] - keyG;
    const db = data[i + 2] - keyB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist <= maxDist) {
      visited[p] = 1;
      stack.push(p);
    }
  };

  for (let x = 0; x < w; x++) { tryPush(x, 0); tryPush(x, h - 1); }
  for (let y = 0; y < h; y++) { tryPush(0, y); tryPush(w - 1, y); }

  while (stack.length > 0) {
    const p = stack.pop();
    const x = p % w;
    const y = (p / w) | 0;
    const i = p * 4;

    const dr = data[i] - keyR;
    const dg = data[i + 1] - keyG;
    const db = data[i + 2] - keyB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    if (dist <= threshold) {
      data[i + 3] = 0;
    } else {
      const t = (dist - threshold) / feather;
      data[i + 3] = Math.min(data[i + 3], Math.round(t * 255));
    }

    if (x > 0)     tryPush(x - 1, y);
    if (x < w - 1) tryPush(x + 1, y);
    if (y > 0)     tryPush(x, y - 1);
    if (y < h - 1) tryPush(x, y + 1);
  }

  ctx.putImageData(imageData, 0, 0);

  if (scene.textures.exists(targetKey)) scene.textures.remove(targetKey);
  scene.textures.addCanvas(targetKey, canvas);
  return true;
}

class BootScene extends Phaser.Scene {
  constructor() { super('BootScene'); }

  preload() {
    this.load.on('loaderror', (file) => {
      console.warn('[BootScene] Missing asset:', file.key, file.src);
    });

    this.load.image('freetown_map', 'assets/map/freetown_map.jpeg');
    this.load.json('track', 'assets/freetown-track.json');

    const sprites = {
      taxi: 'assets/taxi.jpg',
      sedan: 'assets/sedan.jpg',
      white_sedan: 'assets/white_sedan.jpg',
      sports: 'assets/sports.jpg',
      suv: 'assets/suv.jpg',
      bike: 'assets/bike.jpg',
      truck: 'assets/truck.jpg',
      small_truck: 'assets/small_truck.jpg',
      big_truck: 'assets/big_truck.jpg',
      ped: 'assets/ped.jpg',
      fuel: 'assets/fuel.jpg',
      stall: 'assets/stall.jpg',
      market_stall: 'assets/market_stall.jpg',
      road: 'assets/road.jpg',
      road_tile_set: 'assets/road_tile_set.jpg',
      overhead: 'assets/overhead.jpg',
    };

    Object.entries(sprites).forEach(([key, path]) => this.load.image(key, path));
  }

  create() {
    const targetKeys = [
      'taxi','sedan','white_sedan','sports','suv','bike',
      'truck','small_truck','big_truck','ped','fuel',
      'stall','market_stall','road','road_tile_set','overhead'
    ];

    targetKeys.forEach((key) => {
      if (this.textures.exists(key)) {
        bakeBackgroundKey(this, key, `${key}_clean`, { threshold: 70, feather: 35 });
      }
    });

    this.scene.start('GameScene');
  }
}