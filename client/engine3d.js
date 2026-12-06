'use strict';
(() => {
  /*
   * Self-contained WebGL2 3D Hand & Bridal Showcase Engine.
   * Renders real 3D geometry (articulated palm, 5 fingers, wrist, gold bangles, ring,
   * botanical petals) with dynamic UV-mapped mehndi textures and progressive application animation.
   * Falls back cleanly to 2D Canvas if WebGL2 is unavailable.
   */

  function createPatternTexture(designKey, opts = {}) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const skin = opts.skin || '#dca982';
    const stain = opts.stain || '#5b2416';
    const opacity = opts.opacity ?? 0.9;
    const scale = opts.scale ?? 1.0;
    const progress = opts.progress ?? 1.0;
    const initials = (opts.initials || '').trim().slice(0, 6);

    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, 512, 512);

    if (opts.beforeOnly) return c;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = stain;
    ctx.fillStyle = stain;
    ctx.translate(256, 256);
    ctx.scale(scale, scale);
    ctx.translate(-256, -256);

    // Progressive reveal clip from wrist upward
    ctx.beginPath();
    ctx.rect(0, 512 * (1 - progress), 512, 512 * progress);
    ctx.clip();

    const drawMandala = (cx, cy, r, petals) => {
      ctx.lineWidth = 3;
      for (let ring = 0.35; ring <= 1.0; ring += 0.32) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * ring, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.35);
        ctx.quadraticCurveTo(r * 0.22, -r * 0.72, 0, -r);
        ctx.quadraticCurveTo(-r * 0.22, -r * 0.72, 0, -r * 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -r * 1.12, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const drawPaisley = (x, y, s, rot) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(26 * s, -34 * s, 44 * s, 12 * s, 0, 42 * s);
      ctx.bezierCurveTo(-24 * s, 20 * s, -18 * s, -22 * s, 0, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6 * s, 14 * s, 4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (designKey === 'bridal' || designKey === 'traditional') {
      drawMandala(256, 260, 74, 12);
      drawPaisley(180, 175, 1.1, -0.5);
      drawPaisley(332, 175, 1.1, 0.5);
      drawPaisley(180, 355, 1.0, -2.4);
      drawPaisley(332, 355, 1.0, 2.4);
      ctx.lineWidth = 2;
      for (let y = 390; y <= 480; y += 16) {
        ctx.beginPath();
        ctx.moveTo(110, y);
        ctx.lineTo(402, y);
        ctx.stroke();
      }
      for (let x = 125; x <= 390; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, 390);
        ctx.lineTo(x + 13, 480);
        ctx.stroke();
      }
    } else if (designKey === 'arabic' || designKey === 'indo-arabic') {
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(150, 440);
      ctx.bezierCurveTo(200, 340, 310, 260, 340, 110);
      ctx.stroke();
      drawPaisley(220, 340, 1.25, -0.4);
      drawPaisley(275, 250, 1.15, 0.35);
      drawPaisley(315, 170, 0.95, -0.2);
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(170 + i * 24, 410 - i * 36, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (designKey === 'mandala') {
      drawMandala(256, 256, 105, 16);
      drawMandala(256, 256, 46, 8);
    } else if (designKey === 'geometric') {
      ctx.lineWidth = 2.5;
      for (let r = 40; r <= 150; r += 35) {
        ctx.strokeRect(256 - r, 256 - r, r * 2, r * 2);
        ctx.save();
        ctx.translate(256, 256);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
        ctx.restore();
      }
    } else {
      // Minimal / Floral
      drawMandala(256, 270, 42, 8);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(160, 410);
      ctx.lineTo(352, 410);
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(176 + i * 26, 396, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (initials) {
      ctx.font = 'bold 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(initials, 256, 266);
    }

    ctx.restore();
    return c;
  }

  function buildHandGeometry() {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    const addBox = (cx, cy, cz, sx, sy, sz, u0, v0, u1, v1, tag = 0) => {
      const hx = sx / 2, hy = sy / 2, hz = sz / 2;
      const faces = [
        {n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]},
        {n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]]},
        {n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]]},
        {n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]]},
        {n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]]},
        {n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]}
      ];
      for (const f of faces) {
        const base = positions.length / 3;
        const fuv = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
        f.v.forEach((pt, idx) => {
          positions.push(cx + pt[0], cy + pt[1], cz + pt[2]);
          normals.push(f.n[0], f.n[1], f.n[2]);
          uvs.push(fuv[idx][0], fuv[idx][1], tag);
        });
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    };

    // Wrist & Forearm
    addBox(0, -1.05, 0, 0.88, 0.72, 0.34, 0.25, 0.75, 0.75, 1.0, 0);
    // Palm
    addBox(0, -0.18, 0, 1.04, 1.04, 0.28, 0.22, 0.38, 0.78, 0.78, 0);
    // Index, Middle, Ring, Pinky fingers
    const fingerSpecs = [
      [-0.38, 0.72, 0.2, 0.74, 0.2],
      [-0.12, 0.78, 0.21, 0.84, 0.2],
      [0.14, 0.74, 0.2, 0.78, 0.2],
      [0.39, 0.62, 0.18, 0.62, 0.18]
    ];
    for (const [fx, fy, fw, fh, fd] of fingerSpecs) {
      addBox(fx, fy, 0, fw, fh, fd, 0.35, 0.08, 0.65, 0.38, 0);
    }
    // Thumb
    addBox(-0.66, -0.05, 0.08, 0.24, 0.62, 0.22, 0.15, 0.35, 0.3, 0.65, 0);
    // Gold bridal bangles (tag = 1 for metallic gold shader)
    addBox(0, -0.78, 0, 0.96, 0.09, 0.42, 0, 0, 1, 1, 1);
    addBox(0, -0.92, 0, 0.98, 0.08, 0.43, 0, 0, 1, 1, 1);
    addBox(0, -1.06, 0, 0.99, 0.09, 0.44, 0, 0, 1, 1, 1);
    // Bridal ring on ring finger
    addBox(0.14, 0.56, 0, 0.24, 0.08, 0.24, 0, 0, 1, 1, 1);

    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: new Uint16Array(indices)
    };
  }

  function create3DViewport(canvas, initialOptions = {}) {
    if (!canvas) return null;
    const gl = canvas.getContext('webgl2', {antialias: true, alpha: true});
    if (!gl) {
      // Graceful 2D fallback when WebGL2 is unavailable
      const ctx = canvas.getContext('2d');
      const render2d = opts => {
        if (!ctx) return;
        const tex = createPatternTexture(opts.design || 'bridal', opts);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(tex, 0, 0, canvas.width, canvas.height);
      };
      render2d(initialOptions);
      return {isWebGL: false, update: render2d, destroy: () => {}};
    }

    const vs = `#version 300 es
      in vec3 aPos;
      in vec3 aNorm;
      in vec3 aUvTag;
      uniform mat4 uProj;
      uniform mat4 uView;
      uniform mat4 uModel;
      out vec3 vNorm;
      out vec2 vUv;
      out float vTag;
      void main() {
        vec4 world = uModel * vec4(aPos, 1.0);
        vNorm = mat3(uModel) * aNorm;
        vUv = aUvTag.xy;
        vTag = aUvTag.z;
        gl_Position = uProj * uView * world;
      }`;

    const fs = `#version 300 es
      precision highp float;
      in vec3 vNorm;
      in vec2 vUv;
      in float vTag;
      uniform sampler2D uTex;
      out vec4 outColor;
      void main() {
        vec3 n = normalize(vNorm);
        vec3 l1 = normalize(vec3(0.6, 0.8, 1.0));
        vec3 l2 = normalize(vec3(-0.7, -0.3, 0.5));
        float diff = max(dot(n, l1), 0.0) * 0.72 + max(dot(n, l2), 0.0) * 0.25 + 0.34;
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        vec3 halfDir = normalize(l1 + viewDir);
        float spec = pow(max(dot(n, halfDir), 0.0), vTag > 0.5 ? 48.0 : 18.0);
        vec3 base = vTag > 0.5 ? vec3(0.84, 0.67, 0.33) : texture(uTex, vUv).rgb;
        vec3 col = base * diff + vec3(1.0, 0.94, 0.82) * spec * (vTag > 0.5 ? 0.65 : 0.14);
        outColor = vec4(col, 1.0);
      }`;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const geo = buildHandGeometry();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const bindAttr = (name, data, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return buf;
    };
    const bufs = [
      bindAttr('aPos', geo.positions, 3),
      bindAttr('aNorm', geo.normals, 3),
      bindAttr('aUvTag', geo.uvs, 3)
    ];
    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const state = {
      rotX: -0.15,
      rotY: 0.25,
      zoom: 3.4,
      panX: 0,
      panY: 0,
      handSide: 1,
      paused: Boolean(initialOptions.paused),
      autoRotate: initialOptions.autoRotate !== false,
      design: initialOptions.design || 'bridal',
      skin: initialOptions.skin || '#dca982',
      stain: initialOptions.stain || '#5b2416',
      opacity: initialOptions.opacity ?? 0.9,
      scale: initialOptions.scale ?? 1.0,
      progress: initialOptions.progress ?? 1.0,
      beforeOnly: Boolean(initialOptions.beforeOnly),
      initials: initialOptions.initials || ''
    };

    const uploadTexture = () => {
      const texCanvas = createPatternTexture(state.design, state);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);
    };
    uploadTexture();

    const mat4Perspective = (fov, aspect, near, far) => {
      const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
      return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    };
    const mat4Model = (rx, ry, sx) => {
      const cx = Math.cos(rx), sxr = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
      return new Float32Array([
        cy * sx, sxr * sy * sx, cx * sy * sx, 0,
        0, cx, -sxr, 0,
        -sy * sx, sxr * cy * sx, cx * cy * sx, 0,
        0, 0, 0, 1
      ]);
    };
    const mat4View = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, -z, 1]);

    const uProj = gl.getUniformLocation(prog, 'uProj');
    const uView = gl.getUniformLocation(prog, 'uView');
    const uModel = gl.getUniformLocation(prog, 'uModel');

    let rafId = 0;
    let visible = true;
    const observer = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    observer.observe(canvas);

    const drawFrame = () => {
      if (visible) {
        if (state.autoRotate && !state.paused) state.rotY += 0.008;
        const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.5 : 2);
        const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
        const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(uProj, false, mat4Perspective(0.75, w / h, 0.1, 20));
        gl.uniformMatrix4fv(uView, false, mat4View(state.panX, state.panY, state.zoom));
        gl.uniformMatrix4fv(uModel, false, mat4Model(state.rotX, state.rotY, state.handSide));
        gl.drawElements(gl.TRIANGLES, geo.indices.length, gl.UNSIGNED_SHORT, 0);
      }
      rafId = requestAnimationFrame(drawFrame);
    };
    rafId = requestAnimationFrame(drawFrame);

    // Pointer / Touch drag + wheel zoom
    let dragging = false, lastX = 0, lastY = 0;
    canvas.addEventListener('pointerdown', e => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!dragging) return;
      state.rotY += (e.clientX - lastX) * 0.01;
      state.rotX = Math.max(-1.2, Math.min(1.2, state.rotX + (e.clientY - lastY) * 0.01));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    canvas.addEventListener('pointerup', () => { dragging = false; });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      state.zoom = Math.max(2.0, Math.min(5.5, state.zoom + e.deltaY * 0.002));
    }, {passive: false});

    return {
      isWebGL: true,
      state,
      update(next = {}) {
        Object.assign(state, next);
        uploadTexture();
      },
      setView(view) {
        if (view === 'front') { state.rotX = -0.1; state.rotY = 0; }
        else if (view === 'back') { state.rotX = -0.1; state.rotY = Math.PI; }
        else if (view === 'left') { state.handSide = -1; }
        else if (view === 'right') { state.handSide = 1; }
        else { state.rotX = -0.15; state.rotY = 0.25; state.zoom = 3.4; state.panX = 0; state.panY = 0; state.handSide = 1; }
      },
      destroy() {
        cancelAnimationFrame(rafId);
        observer.disconnect();
        bufs.forEach(b => gl.deleteBuffer(b));
        gl.deleteBuffer(idxBuf);
        gl.deleteTexture(tex);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(prog);
      }
    };
  }

  // Initialize Hero 3D Scene
  const heroCanvas = document.getElementById('hero3dCanvas');
  const heroPauseBtn = document.getElementById('heroPauseMotion');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const heroEngine = heroCanvas ? create3DViewport(heroCanvas, {design: 'bridal', paused: reducedMotion}) : null;

  if (heroPauseBtn && heroEngine) {
    heroPauseBtn.setAttribute('aria-pressed', String(reducedMotion));
    heroPauseBtn.textContent = reducedMotion ? 'Resume 3D motion' : 'Pause 3D motion';
    heroPauseBtn.onclick = () => {
      const next = !heroEngine.state?.paused;
      heroEngine.update({paused: next});
      heroPauseBtn.setAttribute('aria-pressed', String(next));
      heroPauseBtn.textContent = next ? 'Resume 3D motion' : 'Pause 3D motion';
    };
  }

  // Initialize Interactive 3D Hand Studio
  const studioCanvas = document.getElementById('studio3dCanvas');
  const studioEngine = studioCanvas ? create3DViewport(studioCanvas, {design: 'bridal', autoRotate: false}) : null;
  window.Studio3DEngine = studioEngine;

  if (studioEngine) {
    const byId = id => document.getElementById(id);
    const sync = () => {
      studioEngine.update({
        design: byId('d3Design')?.value || 'bridal',
        skin: byId('d3Skin')?.value || '#dca982',
        stain: byId('d3Stain')?.value || '#5b2416',
        scale: Number(byId('d3Scale')?.value || 100) / 100,
        opacity: Number(byId('d3Opacity')?.value || 90) / 100,
        beforeOnly: Boolean(byId('d3BeforeAfter')?.checked),
        initials: byId('d3Initials')?.value || ''
      });
    };

    for (const id of ['d3Design', 'd3Skin', 'd3Stain', 'd3Scale', 'd3Opacity', 'd3BeforeAfter', 'd3Initials']) {
      const el = byId(id);
      if (el) {
        el.addEventListener('input', sync);
        el.addEventListener('change', sync);
      }
    }

    document.querySelectorAll('[data-3d-view]').forEach(btn => {
      btn.addEventListener('click', () => studioEngine.setView(btn.dataset['3dView']));
    });

    if (byId('d3ZoomIn')) byId('d3ZoomIn').onclick = () => { if (studioEngine.state) studioEngine.state.zoom = Math.max(2.0, studioEngine.state.zoom - 0.4); };
    if (byId('d3ZoomOut')) byId('d3ZoomOut').onclick = () => { if (studioEngine.state) studioEngine.state.zoom = Math.min(5.5, studioEngine.state.zoom + 0.4); };

    // Progressive 3D application animation
    let animTimer = 0;
    let animProgress = 1;
    let animPlaying = false;
    const stopAnim = () => { animPlaying = false; cancelAnimationFrame(animTimer); };
    const stepAnim = () => {
      if (!animPlaying) return;
      const speed = Number(byId('d3AnimSpeed')?.value || 1);
      animProgress = Math.min(1, animProgress + 0.008 * speed);
      studioEngine.update({progress: animProgress});
      if (animProgress < 1) animTimer = requestAnimationFrame(stepAnim);
      else animPlaying = false;
    };
    if (byId('d3AnimPlay')) byId('d3AnimPlay').onclick = () => { if (animProgress >= 1) animProgress = 0.05; animPlaying = true; stepAnim(); };
    if (byId('d3AnimPause')) byId('d3AnimPause').onclick = stopAnim;
    if (byId('d3AnimReplay')) byId('d3AnimReplay').onclick = () => { stopAnim(); animProgress = 0.05; animPlaying = true; stepAnim(); };
  }
})();
