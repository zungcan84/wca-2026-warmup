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
    has: (photo) => textures.has(photo),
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
