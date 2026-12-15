import { cubicBezier } from 'motion';

// The artist's coordinate system is the source image, top-left origin.
// All joints reference the original texture. No secondary character images.
export const appealIds = ['60', '63', '40'] as const;
export type Performer = (typeof appealIds)[number];
export const canAppeal = (id: string): id is Performer =>
  (appealIds as readonly string[]).includes(id);
export const appealLength = 1190;
export const appealCue = 220;
export const poses: Record<Performer, string> = {
  '60': '気合い',
  '63': '決めポーズ',
  '40': '引っぱれ！',
};
const anticipate = cubicBezier(0.42, 0, 0.65, 1);
const snap = cubicBezier(0.16, 1, 0.3, 1);
const settle = cubicBezier(0.22, 0.9, 0.28, 1);
const unit = (t: number) => Math.max(0, Math.min(1, t));
function fade(a: number, b: number, value: number) {
  const t = unit((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export function action(t: number) {
  // Movement towards the ground before a pose. The lift overshoots slightly,
  // comes to rest, holds, and releases. Motion of fabric follows 120 ms later.
  const load = anticipate(unit(t / 220)) * (1 - snap(unit((t - 220) / 180)));
  const pose = snap(unit((t - 220) / 180)) * (1 - settle(unit((t - 665) / 405)));
  const recoil = fade(273, 325, t) * (1 - settle(unit((t - 325) / 230)));
  return { load, pose, recoil };
}
type Bone = readonly [xx: number, yx: number, xy: number, yy: number, dx: number, dy: number];
type Influence = readonly [bone: number, weight: number];
const rest: Bone = [1, 0, 0, 1, 0, 0];
const pi = Math.PI;
function joint(
  x: number,
  y: number,
  angle: number,
  dx = 0,
  dy = 0,
  sx = 1,
  sy = 1,
  parent: Bone = rest,
): Bone {
  const s = Math.sin((angle * pi) / 180),
    c = Math.cos((angle * pi) / 180);
  const xx = c * sx,
    xy = -s * sy,
    yx = s * sx,
    yy = c * sy;
  const tx = x + dx - xx * x - xy * y,
    ty = y + dy - yx * x - yy * y;
  const [a, b, d, e, u, v] = parent;
  return [
    a * xx + d * yx,
    b * xx + e * yx,
    a * xy + d * yy,
    b * xy + e * yy,
    a * tx + d * ty + u,
    b * tx + e * ty + v,
  ];
}
type Rig = {
  width: number;
  height: number;
  weights: (x: number, y: number) => Influence[];
  bones: (t: number, idle: number) => Bone[];
};

// Elbows stay together while the shoulders compress, head goes down, eyes
// come up first. Feet remain planted. Each end of the headband has its own lag.
const stance: Rig = {
  width: 784,
  height: 1100,
  weights(x, y) {
    const hips = fade(1020, 480, y);
    const head =
      fade(226, 173, y) * fade(538, 480, x) * (1 - fade(180, 187, y) * (1 - fade(274, 349, x)));
    const chest = fade(474, 354, y);
    const sash = fade(334, 219, x) * fade(410, 480, y) * fade(610, 540, y);
    const tail = head * fade(355, 188, x);
    const band1 = tail * fade(131, 113, y + (x - 287) * 0.15);
    const band2 = tail - band1;
    const upper = (1 - head) * chest;
    const floor = (1 - chest) * (1 - sash);
    return [
      [0, floor * (1 - hips)],
      [1, floor * hips],
      [2, upper],
      [3, head - tail],
      [4, band1],
      [5, band2],
      [6, sash * (1 - chest)],
    ];
  },
  bones(t, idle) {
    const { load, pose, recoil } = action(t);
    const lag = action(t - 120);
    const breath = Math.sin(idle * 2.62);
    const pulse = pose + 0.22 * recoil;
    const up = -28 * pulse + 42 * load;
    const hip = joint(
      380,
      564,
      1.8 * load - 1.25 * pose,
      -18 * load + 7 * pose,
      24 * load - 5 * pose,
    );
    const chest = joint(
      395,
      422,
      -4.7 * load + 2.3 * pulse,
      13 * load - 4 * pose,
      up - breath * 4,
      1 + 0.058 * pulse - 0.025 * load,
      1 + 0.015 * breath - 0.052 * load,
    );
    const head = joint(
      424,
      192,
      -10 * load + 7.5 * pulse,
      -10 * load - 2 * pulse,
      12 * load - 4 * pose,
      1,
      1,
      chest,
    );
    const tails = (side: number) =>
      joint(
        368,
        125,
        (side === 1 ? 1 : 0.68) *
          (6 * Math.sin(idle * 3.4 + side) - 9 * lag.load + 18 * lag.pose - 12 * pose),
        0,
        0,
        1 + 0.06 * lag.pose,
        1,
        head,
      );
    return [
      rest,
      hip,
      chest,
      head,
      tails(1),
      tails(-1),
      joint(343, 459, 7 * lag.pose - 14 * lag.load + 2 * breath, 0, 0, 1, 1, hip),
    ];
  },
};

function jump(t: number) {
  const p = unit(t / 420);
  return 4 * p * (1 - p); // parabolic trajectory with a level landing
}
const pull: Rig = {
  width: 1000,
  height: 937,
  weights(x, y) {
    if (y < 182) return [[3, 1]];
    const helmet = fade(595, 516, y) * fade(721, 680, x);
    const light = helmet * fade(303, 182, y) * fade(559, 357, x);
    const body = fade(843, 618, y) * (1 - helmet);
    const stem = fade(594, 856, x) * fade(874, 700, y);
    return [
      [3, light],
      [4, helmet - light],
      [5, body * (1 - stem)],
      [6, body * stem],
      [0, 1 - helmet - body],
    ];
  },
  bones(t, idle) {
    const { load, pose, recoil } = action(t);
    const lag = action(t - 120);
    const cycle = Math.sin(idle * 3.25);
    const hop1 = jump(t - 195),
      hop2 = jump(t - 342);
    const tug = pose + 0.27 * recoil;
    const chest = joint(
      522,
      688,
      -6 * tug + 5 * load,
      -44 * tug + 30 * load,
      -31 * tug + 17 * load + cycle * 3,
    );
    const helmet = joint(480, 541, -5.4 * tug + 5 * load + cycle * 0.62, -5 * tug, 0, 1, 1, chest);
    return [
      rest,
      joint(133, 675, -14 * hop1 + cycle * 1.7, -26 * hop1, -131 * hop1 + cycle * 8),
      joint(887, 653, 18 * hop2 - cycle * 1.9, -23 * hop2, -116 * hop2 - cycle * 7),
      joint(318, 232, 7 * cycle + 13 * lag.load - 8 * lag.pose, 0, 0, 1, 1, helmet),
      helmet,
      chest,
      joint(883, 849, -3 * tug + 4 * load, -7 * tug, -6 * tug, 1, 1.05 + 0.06 * tug),
    ];
  },
};

const turn: Rig = {
  width: 1000,
  height: 1021,
  weights(x, y) {
    const upper = fade(517, 342, y);
    const head = fade(247, 189, y) * fade(358, 426, x) * fade(589, 525, x);
    const hairL = fade(393, 153, x) * fade(579, 435, y);
    const hairR = fade(560, 838, x) * fade(770, 494, y);
    const hair = hairL + hairR;
    const headW = (1 - hair) * head;
    const body = 1 - hair - headW;
    const pelvis = fade(940, 482, y);
    const arm = fade(476, 619, x) * fade(260, 361, y) * fade(529, 426, y);
    return [
      [4, hairL],
      [5, hairR],
      [3, headW],
      [2, body * upper * (1 - arm)],
      [6, body * upper * arm],
      [1, body * (1 - upper) * pelvis],
      [0, body * (1 - upper) * (1 - pelvis)],
    ];
  },
  bones(t, idle) {
    const { load, pose, recoil } = action(t);
    const lag = action(t - 120);
    const pulse = pose + 0.2 * recoil;
    const breath = Math.cos(idle * 2.43);
    const hip = joint(
      440,
      523,
      5 * load - 5 * pulse,
      48 * load - 53 * pulse + breath * 3,
      31 * load - 4 * pulse,
    );
    const core = joint(
      442,
      431,
      -11 * load + 9 * pulse + breath * 0.65,
      -34 * load + 28 * pulse,
      23 * load - 14 * pulse - 2 * breath,
    );
    const head = joint(466, 213, -11 * pulse + 7 * load, -6 * pulse, 2 * breath, 1, 1, core);
    const curl = lag.pose - pose;
    const sweep = lag.load - load;
    return [
      rest,
      hip,
      core,
      head,
      joint(367, 296, 9 * curl - 8 * sweep + breath * 2, 5 * lag.pose, 12 * lag.load, 1, 1, core),
      joint(
        509,
        294,
        -3 * curl + 4 * sweep - breath * 1.8,
        12 * lag.pose,
        -14 * lag.load,
        1,
        1,
        core,
      ),
      joint(478, 303, -14 * pulse + 11 * load, 0, -6 * pose, 1, 1, core),
    ];
  },
};
const rigs: Record<Performer, Rig> = { '60': stance, '40': pull, '63': turn };

// Precompute sparse weights in image space once. Only rigid joint matrices
// and weighted vertex positions change per frame. UVs never change.
export function buildSkin(id: Performer) {
  const rig = rigs[id];
  const { width, height } = rig;
  const coords: number[] = [],
    bindings: number[] = [],
    triangles: number[] = [];
  const ny = Math.round((56 * height) / width);
  function panel(
    nx: number,
    lines: number[],
    left: (y: number) => number,
    right: (y: number) => number,
    bone?: number,
  ) {
    for (let j = 0; j < lines.length; j++)
      for (let i = 0; i <= nx; i++) {
        const y = lines[j];
        const x = left(y) + ((right(y) - left(y)) * i) / nx;
        const k = coords.length / 2;
        coords.push(x, y);
        const binding = bone ? [[bone, 1]] : rig.weights(x, y).filter(([, w]) => w > 1e-6);
        const total = binding.reduce((sum, [, w]) => sum + w, 0);
        for (const [index, w] of binding) bindings.push(k * 2, index, w / total);
        if (i < nx && j < lines.length - 1)
          triangles.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1);
      }
  }
  const lines = Array.from({ length: ny + 1 }, (_, i) => (i / ny) * height);
  if (id === '40') {
    // Route UV seams through clear pixels. The two independent jump arcs
    // must not stretch the points on the helmet or on the flower stem.
    const boundary = (xy: number[][]) => (y: number) => {
      const j = xy.findIndex((a) => a[0] >= y);
      if (j < 0) return xy[xy.length - 1][1];
      if (!j) return xy[0][1];
      const [a, b] = xy[j - 1],
        [c, d] = xy[j];
      return b + ((d - b) * (y - a)) / (c - a);
    };
    const left = [
      [0, 250],
      [286, 250],
      [298, 245],
      [306, 231],
      [317, 223],
      [332, 189],
      [377, 168],
      [474, 173],
      [504, 204],
      [518, 222],
      [540, 245],
      [742, 243],
      [937, 242],
    ];
    const right = [
      [0, 731],
      [600, 736],
      [639, 767],
      [657, 798],
      [682, 825],
      [706, 845],
      [711, 850],
      [724, 850],
      [736, 845],
      [748, 847],
      [755, 849],
      [769, 916],
      [802, 980],
      [937, 997],
    ];
    const splitY = Array.from(
      new Set([...lines, ...left.map((p) => p[0]), ...right.map((p) => p[0])]),
    ).sort((a, b) => a - b);
    panel(36, splitY, boundary(left), boundary(right));
    panel(2, splitY, () => 0, boundary(left), 1);
    panel(2, splitY, boundary(right), () => width, 2);
  } else {
    if (id === '60') {
      lines.push(178, 180, 187, 190);
      lines.sort((a, b) => a - b);
    }
    panel(
      56,
      lines,
      () => 0,
      () => width,
    );
  }
  const indices = new Uint16Array(triangles);
  const restXY = new Float32Array(coords);
  const uv = restXY.map((v, k) => v / (k % 2 ? height : width));
  const posed = new Float32Array(coords.length);
  const weights = new Float32Array(bindings);
  function deform(time: number, idle: number) {
    const bones = rig.bones(time, idle);
    posed.fill(0);
    for (let i = 0; i < weights.length; i += 3) {
      const k = weights[i],
        w = weights[i + 2];
      const [a, b, c, d, u, v] = bones[weights[i + 1]];
      const x = restXY[k],
        y = restXY[k + 1];
      posed[k] += w * (a * x + c * y + u);
      posed[k + 1] += w * (b * x + d * y + v);
    }
    return posed;
  }
  return { uv, indices, deform, width, height };
}
export type Skin = ReturnType<typeof buildSkin>;
