// Shared by the static site build and the interactive proof sheet.
// Coordinates use z for height. Stage numbers are the first pass a voxel appears in.
const JournalArt = (() => {
  const { sin, cos, PI, abs, hypot, floor, round, min, max } = Math;
  const tau = 2 * PI;
  const width = 240,
    height = 168,
    size = 80,
    plane = size * size,
    origin = 40 + 40 * size + 32 * plane;
  const ink = [
    [6, 10, 65],
    [15, 22, 118],
    [24, 36, 180],
    [34, 53, 228],
    [43, 72, 255],
    [81, 118, 255],
    [133, 163, 255],
    [186, 207, 255],
    [237, 246, 255],
  ];
  const paper = [233, 236, 255],
    grid = [189, 199, 255];
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function hash(text) {
    let n = 2166136261;
    for (const char of text.normalize("NFC")) n = Math.imul(n ^ char.codePointAt(0), 16777619);
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    return (n ^ (n >>> 15)) >>> 0;
  }
  function stream(seed, pass) {
    let state = hash(seed + "|" + pass);
    return (lo, hi) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return lo + floor(((hi - lo + 1) * state) / 4294967296);
    };
  }
  function chooseFamily(seed, preferred, previous) {
    const types = Object.keys(systems);
    const name = preferred || types[stream(seed, "type")(0, types.length - 1)];
    if (!Object.hasOwn(systems, name)) throw new Error("Unknown system " + name);
    if (name !== previous) return name;
    const alternatives = types.filter((type) => type !== previous);
    return alternatives[stream(seed, "alternate")(0, alternatives.length - 1)];
  }

  // Resolve the full timeline, including cached covers, from oldest to newest.
  function planFamilies(requests) {
    let previous;
    return requests.map(([seed, preferred]) => {
      previous = chooseFamily(seed, preferred, previous);
      return previous;
    });
  }

  function world(seed, family, pass) {
    const random = stream(seed, "form"),
      grow = stream(seed, "growth"),
      detail = stream(seed, "details");
    const voxels = new Uint8Array(size * plane);
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    function set(x, y, z, shade, stage = 1) {
      x = round(x);
      y = round(y);
      z = round(z);
      if (x <= -40 || x >= 39 || y <= -40 || y >= 39 || z <= -32 || z >= 47) throw new RangeError("Volume exceeded");
      const i = origin + x + y * size + z * plane;
      const u = x + y + 1,
        v = (x - y) / 2 - z - 0.5;
      left = min(left, u - 1);
      right = max(right, u + 1);
      top = min(top, v - 1);
      bottom = max(bottom, v + 1);
      if (stage <= pass) voxels[i] = shade;
    }
    function box(x, y, z, w, d, h, shade, stage = 1) {
      for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) for (let c = 0; c < h; c++) set(x + a, y + b, z + c, shade, stage);
    }
    function line(a, b, shade, stage = 2) {
      const steps = max(1, ...a.map((v, i) => abs(v - b[i])));
      for (let t = 0; t <= steps; t++) set(...a.map((v, i) => v + ((b[i] - v) * t) / steps), shade, stage);
    }
    function ball(x, y, z, r, shade, stage = 1) {
      const bound = Math.ceil(r);
      for (let i = -bound; i <= bound; i++)
        for (let j = -bound; j <= bound; j++)
          for (let k = -bound; k <= bound; k++) if (i * i + j * j + k * k <= r * r) set(x + i, y + j, z + k, shade, stage);
    }
    const name = chooseFamily(seed, family);
    systems[name]({ set, box, line, ball, random, grow, detail });
    return { name, voxels, left, right, top, bottom };
  }

  // A rectangular grid packed around a tall centre. Skywalks never start above a roof.
  function city({ random, grow, detail, box, set, line }) {
    const spacing = random(9, 11),
      radius = random(14, 17);
    const towers = [];
    const tallest = random(24, 33),
      mirror = random(0, 1),
      density = random(2, 5);
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++) {
        const r = random(2, 4);
        const h = x === 0 && y === 0 ? tallest : mirror && x === -1 && y === 0 ? tallest - 1 : random(6, 24) - max(0, x - y) * 3;
        if (h < 5 || (x && y && random(0, density) === 0)) continue;
        towers.push({ x: x * spacing, y: y * spacing, r, h });
      }
    for (let x = -radius; x <= radius; x++)
      for (let y = -radius; y <= radius; y++) {
        const d = max(abs(x), abs(y));
        if (abs(x) + abs(y) > 2 * radius - 4) continue;
        box(x, y, -4 + floor(d / 6), 1, 1, 5 - floor(d / 6), d === radius ? 2 : 4);
      }
    for (const { x, y, r, h } of towers) {
      const style = grow(0, 2);
      box(x - r, y - r, 1, 2 * r + 1, 2 * r + 1, h, style + 3);
      const roof = h + 1;
      box(x - r, y - r, roof, 2 * r + 1, 2 * r + 1, 1, 6, 2);
      box(x - r + 1, y - r + 1, roof + 1, 2 * r - 1, 2 * r - 1, grow(1, 3), 4, 2);
      for (const other of towers) {
        if ((other.x === x + spacing && other.y === y) || (other.x === x && other.y === y + spacing)) {
          const z = floor(min(h, other.h) * 0.72);
          line([x, y, z], [other.x, other.y, z], 5);
          line([x, y, z - 1], [other.x, other.y, z - 1], 2);
        }
      }
      const interval = detail(2, 4);
      for (let z = 2; z < h; z += interval)
        for (let i = 1 - r; i < r; i++) {
          if (style !== 1 && i % 2) continue;
          set(x + r, y + i, z, detail(0, 4) ? 2 : 9, 3);
          set(x + i, y - r, z, detail(0, 4) ? 2 : 9, 3);
        }
      if (h >= 22 || detail(0, 2) === 0) {
        const tip = roof + detail(5, 10);
        line([x, y, roof + 2], [x, y, tip], 3, 3);
        set(x, y, tip, 9, 3);
      }
    }
  }
  // Two meandering banks share a water level. Trees need dry soil and space.
  function valley({ random, grow, detail, set, box }) {
    const phase = random(0, 628) / 100,
      slope = random(-4, 4) / 10,
      freq = random(12, 26) / 100;
    const radius = random(16, 19),
      crest = random(8, 15),
      river = random(2, 4);
    const trees = [];
    for (let x = -radius; x <= radius; x++)
      for (let y = -radius; y <= radius; y++) {
        const d = max(abs(x), abs(y));
        const edge = radius + 0.9 * sin(0.6 * x + phase) + sin(0.5 * y);
        if (d > edge || abs(x) + abs(y) > radius * 1.7) continue;
        const bank = abs(y - 4 * sin(x * freq + phase) - slope * x);
        const water = bank < river;
        const peak = (1 + cos(x * 0.21 + phase + y * 0.12)) * 0.5;
        const elevation = 1 + peak * crest * min(1, (bank - river) / 9) + sin(x * 0.32 - y * 0.4);
        const top = water ? 0 : max(1, 2 * round(elevation / 2));
        const bottom = -13 + floor(0.48 * d) + floor(sin((x + y) * 0.5) * 1.5);
        for (let z = bottom; z <= top; z++) {
          const tone = z === top ? (water ? 3 : top > 10 ? 6 : 4) : z < 0 ? (z % 4 === 0 ? 4 : 2) : 3;
          set(x, y, z, tone);
        }
        if (water && x >= edge - 1 && x > radius - 3) {
          const length = grow(13, 17);
          box(x + 1, y, -length, 1, 1, length + 1, grow(4, 6), 2);
        }
        if (!water && top < 11 && bank > river + 1 && grow(0, 23) === 0 && trees.every(([u, v]) => hypot(x - u, y - v) > 5)) trees.push([x, y, top]);
        if (water && detail(0, 7) === 0) set(x, y, 0, 6, 3);
      }
    for (const [x, y, z] of trees) {
      const h = grow(4, 8);
      box(x, y, z + 1, 1, 1, h, 2, 2);
      for (let i = 2; i <= h; i++) {
        const r = floor((h - i + 1) / 3);
        box(x - r, y - r, z + i, 2 * r + 1, 2 * r + 1, 1, i % 2 ? 2 : 1, 2);
      }
      set(x, y, z + h + 1, 6, 3);
    }
  }
  // Faceted prisms lean away from the nucleation point. Each tip tapers to one cell.
  function mineral({ random, grow, detail, set, ball }) {
    const count = random(4, 7),
      phase = random(0, 628) / 100,
      tilt = random(2, 9);
    function prism(x, y, h, r, lean, a, stage) {
      for (let z = 0; z <= h; z++) {
        const radius = min(r, (h - z) * 0.62);
        const cx = x + (lean * cos(a) * z) / h,
          cy = y + (lean * sin(a) * z) / h;
        for (let i = -r; i <= r; i++)
          for (let j = -r; j <= r; j++) {
            const u = i * cos(a) + j * sin(a),
              v = i * sin(a) - j * cos(a);
            const side = abs(u) * 0.866 + abs(v) * 0.5;
            if (max(abs(v), side) > radius + 0.2) continue;
            const tone = abs(v) > side ? 3 : u > 0 ? 5 : 4;
            set(round(cx) + i, round(cy) + j, z, tone + (radius < r ? 2 : 0), stage);
          }
      }
    }
    prism(0, 0, random(27, 36), random(4, 6), tilt, phase, 1);
    for (let i = 0; i < count; i++) {
      const a = phase + (tau * (i + 0.5)) / count;
      prism(6 * cos(a), 6 * sin(a), grow(13, 26), grow(2, 4), grow(7, 16), a, 2);
    }
    for (let i = 0; i < 21; i++) {
      const a = detail(0, 628) / 100,
        r = detail(6, 14);
      ball(r * cos(a), r * sin(a), detail(-2, 1), detail(2, 3), detail(2, 5), 3);
    }
  }
  // Rings share an inclined plane, with a clear band between the crust and first orbit.
  function orbit({ random, grow, detail, set, ball }) {
    const r = random(10, 15),
      tilt = random(-85, 85) / 100,
      angle = random(0, 628) / 100;
    const stripes = random(3, 7);
    for (let x = -r; x <= r; x++)
      for (let y = -r; y <= r; y++)
        for (let z = -r; z <= r; z++) {
          if (x * x + y * y + z * z > r * r) continue;
          const band = sin(((z + tilt * x + 1.2 * cos(y * 0.35 + angle)) * PI) / stripes);
          set(x, y, z, band > 0.63 ? 6 : band < -0.65 ? 3 : 4);
        }
    const outer = r + grow(7, 10);
    function point(a, radius) {
      const u = radius * cos(a),
        v = radius * sin(a);
      return [u * cos(angle) - v * sin(angle) * cos(tilt), u * sin(angle) + v * cos(angle) * cos(tilt), v * sin(tilt)];
    }
    for (let i = r + 4; i <= outer; i++) {
      if (i === outer - 2) continue;
      for (let t = 0; t < 360; t++) {
        const [x, y, z] = point((t * tau) / 360, i);
        set(x, y, z, i === outer ? 3 : 5, 2);
        set(x, y, z - 1, 3, 2);
      }
    }
    const moons = detail(1, 3);
    for (let i = 0; i < moons; i++) {
      const a = angle + (i * tau) / moons;
      const [x, y, z] = point(a, outer + 5);
      ball(x, y, z, detail(2, 4), detail(3, 6), 3);
    }
  }
  // Subdivide the edges of a cube twice and keep the corners.
  function lattice({ random, grow, detail, box }) {
    const gap = random(1, 4),
      mode = random(0, 2),
      extent = 9 + gap;
    const post = detail(1, 2);
    const holes = grow(0, 1);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const axes = abs(i) + abs(j) + abs(k);
          if (axes < 2 || (axes === 2 && ((mode === 1 && k === 0) || (mode === 2 && i === 0)))) continue;
          const x = i * extent,
            y = j * extent,
            z = k * extent;
          const shade = axes === 3 ? random(3, 5) : grow(3, 6);
          for (let a = -1; a <= 1; a++)
            for (let b = -1; b <= 1; b++)
              for (let c = -1; c <= 1; c++) {
                const rank = abs(a) + abs(b) + abs(c);
                if (rank < 2 && holes) continue;
                box(x + a * 3 - 1, y + b * 3 - 1, z + c * 3 - 1, 3, 3, 3, rank === 3 ? shade : shade - 1, axes === 3 ? 1 : 2);
              }
          if (axes === 2)
            box(x ? x - 1 : -extent, y ? y - 1 : -extent, z ? z - 1 : -extent, x ? 3 : 2 * extent, y ? 3 : 2 * extent, z ? 3 : 2 * extent, 2, 3);
        }
    // Slender columns join the top and bottom levels.
    for (let n = -1; n <= 1; n += 2) {
      for (let m = -1; m <= 1; m += 2) {
        box(n * extent - post, m * extent - post, -extent, 2 * post + 1, 2 * post + 1, 2 * extent + 1, 3, 3);
      }
    }
    const core = detail(3, 5);
    box(-core, -core, -core, 2 * core + 1, 2 * core + 1, 2 * core + 1, 7, 3);
  }

  // Fork towards the light, shortening each generation. Foliage only grows at tips.
  function canopy({ random, grow, detail, set, ball }) {
    const radius = random(8, 12),
      height = random(8, 13),
      spread = random(5, 8),
      drift = random(-4, 4);
    const phase = random(0, 628) / 100,
      branches = random(4, 6);
    for (let x = -radius; x <= radius; x++)
      for (let y = -radius; y <= radius; y++) {
        const d = hypot(x, y);
        if (d > radius) continue;
        for (let z = -5 + floor(0.29 * d); z <= 0; z++) set(x, y, z, z === 0 ? 5 : z === -1 ? 3 : 2);
      }
    function branch(x, y, z, a, len, rise, r, depth) {
      const endX = x + len * cos(a),
        endY = y + len * sin(a);
      const steps = Math.ceil(max(abs(len), rise));
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        ball(x + t * len * cos(a), y + t * len * sin(a), z + rise * t, r * (1 - 0.25 * t), 2, depth === 2 ? 1 : 2);
      }
      if (depth === 0) {
        const leaf = detail(3, 6),
          tone = detail(3, 6);
        for (let x = -leaf; x <= leaf; x++)
          for (let y = -leaf; y <= leaf; y++)
            for (let k = -3; k <= 3; k++) {
              if (abs(x) + abs(y) + 2 * abs(k) < leaf * 1.7) set(round(endX) + x, round(endY) + y, z + rise + k, k === 3 ? tone + 1 : tone, 3);
            }
      } else {
        for (const dir of [-1, 1]) {
          branch(endX, endY, z + rise, a + (dir * grow(4, 12)) / 10, spread * depth * 0.46, grow(3, 7), depth === 2 ? 1.6 : 1, depth - 1);
        }
      }
    }
    for (let i = 0; i <= height; i++) ball((i * drift) / height, 0, i, 3.3 - i / height, 2);
    for (let i = 0; i < branches; i++) branch(drift, 0, height, phase + (i * tau) / branches, spread, grow(4, 10), 2, 2);
    branch(drift, 0, height, phase, 1, 10, 2, 2);
  }
  const systems = { lattice, valley, mineral, city, orbit, canopy };
  // Project along (1,-1,1). A grid walk gives exact occlusion without a 3D library.
  // Framing always uses the completed volume, even for intermediate passes.
  function render(seed, family, stage = 4, transparent = false) {
    const { name, voxels, left: l, right: r, top: t, bottom: b } = world(seed, family, stage);
    const scale = min((width - 26) / (r - l), (height - 24) / (b - t));
    const data = new Uint8ClampedArray(width * height * 4);

    for (let sy = 0; sy < height; sy++)
      for (let sx = 0; sx < width; sx++) {
        const u = (sx + 0.5 - width / 2) / scale + (l + r) / 2;
        const v = (sy + 0.5 - height / 2) / scale + (t + b) / 2;
        const start = min(39 - u / 2, 40 + u / 2, 47 + v) - 0.00001;
        const end = max(-40 - u / 2, u / 2 - 39, -32 + v);
        const x = u / 2 + start,
          y = u / 2 - start,
          z = start - v;
        let index = origin + floor(x) + size * floor(y) + plane * floor(z);
        let dx = x - floor(x),
          dy = 1 - y + floor(y),
          dz = z - floor(z),
          face = 0;
        let color = sx % 12 === 0 && sy % 12 === 0 ? grid : paper;
        for (let dist = 0; dist < start - end; ) {
          const cell = voxels[index];
          if (cell) {
            let light = face === plane ? 2 : face === 1 ? -2 : 0;
            const tone = cell;
            if (stage === 4) {
              const front = index + face,
                axis = face === plane ? 1 : plane,
                across = face === -size ? 1 : size;
              const ao = !!voxels[front + axis] + !!voxels[front - axis] + !!voxels[front + across] + !!voxels[front - across];
              light -= ao * 0.66;
              // A distant light from the upper left casts shadows over the roof below.
              if (face !== 1) {
                for (let j = 1; j <= 18 && floor(front / plane) + j < size; j++) {
                  const offset = floor(j * 0.65);
                  if (front % size < offset || floor(front / size) % size < offset) break;
                  if (voxels[front + j * plane - offset * (size + 1)]) {
                    light -= 1.65;
                    break;
                  }
                }
              }
              light += bayer[(sx & 3) + 4 * (sy & 3)] / 16 - 0.4;
            }
            color = ink[tone === 9 ? 8 : min(8, max(0, round(tone + light)))];
            break;
          }
          if (dx < dy && dx < dz) {
            dist = dx++;
            face = 1;
          } else if (dy < dz) {
            dist = dy++;
            face = -size;
          } else {
            dist = dz++;
            face = plane;
          }
          index -= face;
        }
        const p = (sy * width + sx) * 4;
        if (transparent && color === paper) continue;
        if (transparent && color === grid) {
          data.set([69, 76, 248, 70], p);
          continue;
        }
        data[p] = color[0];
        data[p + 1] = color[1];
        data[p + 2] = color[2];
        data[p + 3] = 255;
      }
    return { width, height, data, name };
  }
  return { render, planFamilies, systems: Object.keys(systems) };
})();
if (typeof module !== "undefined") module.exports = JournalArt;
