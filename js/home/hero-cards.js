/**
 * hero-cards.js — Draws the photo cards of the voting hero as soft sheets (WebGL, no library).
 * Every card is a fine grid whose points are placed one by one, so it can bend while it travels.
 * Returns null without WebGL: hero.js then moves the plain <img> cards.
 */
const GRID = 18; // squares per side
const VERTEX = `attribute vec2 p; attribute vec2 t; uniform vec2 size; varying vec2 uv;
void main() { uv = t; gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.); }`;
const FRAGMENT = `precision mediump float; varying vec2 uv; uniform sampler2D img;
void main() { gl_FragColor = vec4(texture2D(img, uv).rgb, 1.); }`;

export const cardPainter = (canvas) => {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const index = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const a = y * (GRID + 1) + x;
      index.push(a, a + 1, a + GRID + 1, a + 1, a + GRID + 2, a + GRID + 1);
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);

  const points = new Float32Array((GRID + 1) ** 2 * 4);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, points.byteLength, gl.DYNAMIC_DRAW);
  ["p", "t"].forEach((name, i) => {
    const place = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 16, i * 8);
  });
  const size = gl.getUniformLocation(program, "size");

  const textures = new Map(); // photo url → texture
  let width = 0;
  let height = 0;

  return {
    // throws when the photo comes from another host without CORS headers
    add(img) {
      const key = img.getAttribute("src");
      if (textures.has(key) || !img.naturalWidth) return;
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      textures.set(key, { texture, ratio: img.naturalWidth / img.naturalHeight });
    },

    resize(w, h) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      width = w;
      height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    clear() {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(size, width, height);
    },

    // place(u, v) → [x, y] of the point at u, v (0…1) of the card; `ratio` = shape of the card
    card(key, ratio, place) {
      const photo = textures.get(key);
      if (!photo) return;
      // same crop as object-fit: cover
      const su = Math.min(1, ratio / photo.ratio);
      const sv = Math.min(1, photo.ratio / ratio);
      let i = 0;
      for (let y = 0; y <= GRID; y++) {
        for (let x = 0; x <= GRID; x++) {
          const u = x / GRID;
          const v = y / GRID;
          [points[i], points[i + 1]] = place(u, v);
          i += 2;
          points[i++] = 0.5 + (u - 0.5) * su;
          points[i++] = 0.5 + (v - 0.5) * sv;
        }
      }
      gl.bindTexture(gl.TEXTURE_2D, photo.texture);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, points);
      gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
    }
  };
};

// ══ Hover ══
// Hover of the photo cards (as the discs on a24.raviklaassens.com): the card leans towards the mouse and
// keeps its size.
const LEAN = 0.15; // rad at the edge of the card

export const cardHover = () => ({ x: 0, y: 0, toX: 0, toY: 0 });

/** one step in time; returns true while the card moves */
export const stepHover = (hover, on, sec) => {
  const step = (key, to, rate) => {
    const left = to - hover[key];
    hover[key] = Math.abs(left) < 0.001 ? to : hover[key] + left * (1 - Math.exp(-rate * sec));
    return hover[key] !== to;
  };
  const moves = [step("x", on ? hover.toX : 0, 7), step("y", on ? hover.toY : 0, 7)];
  return moves.includes(true);
};

/** moves a point of the card: leaning in space */
export const lean = (hover, box) => {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const far = Math.max(box.w, box.h) * 2.2;
  const ax = hover.x * LEAN;
  const ay = hover.y * LEAN;
  return ([px, py]) => {
    const x = px - cx;
    const y = py - cy;
    const depth = far / (far + x * Math.sin(ax) + y * Math.sin(ay)); // the side under the mouse goes down
    return [cx + x * Math.cos(ax) * depth, cy + y * Math.cos(ay) * depth];
  };
};
