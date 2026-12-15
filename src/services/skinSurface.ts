import type { Skin } from './appeals';

type Surface = {
  canvas: HTMLCanvasElement;
  render: (positions: Float32Array) => void;
  release: () => void;
};
type Viewport = { width: number; height: number; x: number; y: number; scale: number };
const bleed = 0.13;

function viewport(w: number, h: number, skin: Skin, limit: number): Viewport {
  const dpr = Math.min(2, Math.max(1.6, window.devicePixelRatio || 1), limit / Math.max(w, h));
  const scale = dpr * Math.min(w / skin.width, h / skin.height);
  return {
    width: Math.round(w * dpr * (1 + bleed * 2)),
    height: Math.round(h * dpr * (1 + bleed * 2)),
    x: w * dpr * (0.5 + bleed) - (skin.width * scale) / 2,
    y: h * dpr * (1 + bleed) - skin.height * scale,
    scale,
  };
}

function createCanvas(box: Viewport) {
  const canvas = document.createElement('canvas');
  canvas.className = 'skin-layer';
  canvas.style.cssText =
    'position:absolute;pointer-events:none;inset:-13%;width:126%;height:126%;max-width:none;';
  canvas.width = box.width;
  canvas.height = box.height;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

// Two textures generally suffice. Keep the contexts for reuse between quick
// taps rather than creating a fresh GPU context for every fighter selection.
const available: HTMLCanvasElement[] = [];
function gpu(image: HTMLImageElement, skin: Skin, box: Viewport): Surface | null {
  const canvas = available.pop() ?? createCanvas(box);
  canvas.width = box.width;
  canvas.height = box.height;
  const options: WebGLContextAttributes = {
    alpha: true,
    stencil: false,
    depth: false,
    antialias: false,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  };
  const gl2 = canvas.getContext('webgl2', options);
  const gl = gl2 ?? canvas.getContext('webgl', options);
  if (!gl || gl.isContextLost()) return null;
  canvas.dataset.renderer = gl2 ? 'webgl2' : 'webgl';
  const program = gl.createProgram();
  if (!program) return null;
  const bindShader = (type: number, src: string) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Shader unavailable');
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  };
  bindShader(
    gl.VERTEX_SHADER,
    `
  attribute vec2 aPosition;
  attribute vec2 aUV;
  uniform vec4 uRect;
  varying vec2 vUV;
  void main(){
    gl_Position=vec4(aPosition*uRect.xy+uRect.zw,0.,1.);
    vUV=aUV;
  }`,
  );
  bindShader(
    gl.FRAGMENT_SHADER,
    `
  precision mediump float;
  varying vec2 vUV;
  uniform sampler2D uImage;
  void main(){gl_FragColor=texture2D(uImage,vUV);}`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.viewport(0, 0, box.width, box.height);
  gl.uniform4f(
    gl.getUniformLocation(program, 'uRect'),
    (2 * box.scale) / box.width,
    (-2 * box.scale) / box.height,
    (2 * box.x) / box.width - 1,
    1 - (2 * box.y) / box.height,
  );
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  // Full-size art is often reduced to 200 CSS pixels. Trilinear minification
  // keeps moving hair, stitching and edges quiet at those sizes.
  if (gl2) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const index = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, skin.indices, gl.STATIC_DRAW);
  function attribute(name: string, dynamic = false) {
    const buffer = gl!.createBuffer();
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
    gl!.bufferData(gl!.ARRAY_BUFFER, skin.uv, dynamic ? gl!.DYNAMIC_DRAW : gl!.STATIC_DRAW);
    const location = gl!.getAttribLocation(program!, name);
    gl!.enableVertexAttribArray(location);
    gl!.vertexAttribPointer(location, 2, gl!.FLOAT, false, 0, 0);
    return buffer;
  }
  const uv = attribute('aUV');
  const position = attribute('aPosition', true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  const release = () => {
    gl.deleteBuffer(index);
    gl.deleteBuffer(uv);
    gl.deleteBuffer(position);
    gl.deleteTexture(texture);
    gl.useProgram(null);
    gl.deleteProgram(program);
    canvas.remove();
    if (available.length < 3 && !gl.isContextLost()) {
      canvas.width = canvas.height = 1;
      available.push(canvas);
    }
  };
  if (gl.getError() !== gl.NO_ERROR) {
    release();
    return null;
  }
  return {
    canvas,
    release,
    render(positions) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
      gl.drawElements(gl.TRIANGLES, skin.indices.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}

// The same indexed mesh remains playable when the browser disables WebGL.
// Work in a small bounded buffer only for that fallback. Skip transparent
// samples so a fold in the empty gap between two actors cannot erase them.
function software(image: HTMLImageElement, skin: Skin, box: Viewport): Surface | null {
  const { width, height, scale, x, y } = box;
  const canvas = createCanvas(box);
  const ctx = canvas.getContext('2d');
  const source = document.createElement('canvas');
  const w = (source.width = Math.round(skin.width * scale));
  const h = (source.height = Math.round(skin.height * scale));
  const src = source.getContext('2d', { willReadFrequently: true });
  if (!src || !ctx || !w || !h) return null;
  src.drawImage(image, 0, 0, w, h);
  const rgba = src.getImageData(0, 0, w, h).data;
  const pixels = new Uint32Array(rgba.buffer);
  const frame = ctx.createImageData(width, height);
  const dst = new Uint32Array(frame.data.buffer);
  const uv = skin.uv,
    ind = skin.indices;
  canvas.dataset.renderer = 'canvas';
  return {
    canvas,
    release() {
      canvas.remove();
    },
    render(p) {
      dst.fill(0);
      for (let i = 0; i < ind.length; i += 3) {
        const a = ind[i] * 2,
          b = ind[i + 1] * 2,
          c = ind[i + 2] * 2;
        const ax = x + scale * p[a],
          ay = y + scale * p[a + 1];
        const bx = x + scale * p[b],
          by = y + scale * p[b + 1];
        const cx = x + scale * p[c],
          cy = y + scale * p[c + 1];
        const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (det < 0.01) continue;
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))),
          x1 = Math.min(width, Math.ceil(Math.max(ax, bx, cx)));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))),
          y1 = Math.min(height, Math.ceil(Math.max(ay, by, cy)));
        for (let row = y0; row < y1; row++)
          for (let col = x0; col < x1; col++) {
            const dx = col + 0.5 - ax,
              dy = row + 0.5 - ay;
            const s = (dx * (cy - ay) - dy * (cx - ax)) / det;
            const t = (dy * (bx - ax) - dx * (by - ay)) / det;
            if (s < -0.0001 || t < -0.0001 || s + t > 1.0001) continue;
            const u = uv[a] + s * (uv[b] - uv[a]) + t * (uv[c] - uv[a]);
            const v = uv[a + 1] + s * (uv[b + 1] - uv[a + 1]) + t * (uv[c + 1] - uv[a + 1]);
            const from =
              Math.min(h - 1, Math.max(0, Math.floor(v * h))) * w +
              Math.min(w - 1, Math.max(0, Math.floor(u * w)));
            const to = row * width + col;
            const alpha = rgba[from * 4 + 3];
            if (!alpha) continue;
            if (alpha === 255 || !dst[to]) {
              dst[to] = pixels[from];
              continue;
            }
            // A jumping companion may overlap the translucent helmet.
            const under = frame.data[to * 4 + 3] * (1 - alpha / 255);
            for (let c = 0; c < 3; c++)
              frame.data[to * 4 + c] =
                (alpha * rgba[from * 4 + c] + under * frame.data[to * 4 + c]) / (alpha + under);
            frame.data[to * 4 + 3] = alpha + under;
          }
      }
      ctx.putImageData(frame, 0, 0);
    },
  };
}
export function createSurface(
  container: HTMLElement,
  image: HTMLImageElement,
  skin: Skin,
  softwareOnly = false,
) {
  const w = container.clientWidth,
    h = container.clientHeight;
  if (w < 2 || h < 2 || !image.complete || !image.naturalWidth) return null;
  if (!softwareOnly) {
    try {
      const surface = gpu(image, skin, viewport(w, h, skin, 965));
      if (surface) return surface;
    } catch {
      /* Low-memory devices may reject GPU creation. */
    }
  }
  try {
    return software(image, skin, viewport(w, h, skin, 440));
  } catch {
    return null;
  }
}
