/**
 * EclipseBackground — Compact Dark Monochrome 3D WebGL Particle Morphing
 * Place this file at: Scorer/src/main/resources/static/js/eclipse.js
 *
 * Features:
 * - 20,000-particle Three.js GLSL point cloud with tri-layer silver-white optical glow
 * - Smooth scroll-driven morphing: Harmonic Sphere -> Cube -> Wave Plane -> Helical Cylinder
 * - Scroll-velocity rotation coupling, cursor parallax, and shockwave pulse on form submit
 * - In-scene volumetric eclipse corona and 54 drifting monochrome bokeh stardust motes
 * - Auto-loads Three.js r128 if not already loaded, with a graceful 2D canvas fallback
 */
(function (global) {
  'use strict';

  const THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  const lerp = (a, b, t) => a + (b - a) * t;

  /**
   * Dynamically loads Three.js r128 if not already present on window.
   */
  function loadThreeJS(onReady, onError) {
    if (typeof global.THREE !== 'undefined') {
      onReady();
      return;
    }
    const existing = document.querySelector('script[data-three-loader="true"]');
    if (existing) {
      existing.addEventListener('load', onReady);
      existing.addEventListener('error', onError);
      return;
    }
    const script = document.createElement('script');
    script.src = THREE_CDN;
    script.async = true;
    script.dataset.threeLoader = 'true';
    script.onload = onReady;
    script.onerror = onError;
    document.head.appendChild(script);
  }

  class EclipseBackground {
    constructor(container) {
      if (!container) return;
      this.container = container;
      this.destroyed = false;

      // Respect reduced-motion user preference
      if (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }

      // Three.js & fallback references
      this.renderer = null;
      this.scene = null;
      this.camera = null;
      this.mainMaterial = null;
      this.mainPoints = null;
      this.coreGlowMaterial = null;
      this.coreGlowMesh = null;
      this.bokehMaterial = null;
      this.bokehPoints = null;
      this.fallback2D = null;
      this.fallbackCanvas = null;

      // Motion & interaction state
      this.pointerX = 0;
      this.pointerY = 0;
      this.smoothPointerX = 0;
      this.smoothPointerY = 0;

      this.prevScrollY = global.scrollY || 0;
      this.scrollVelocity = 0;
      this.targetMorphPos = 0;
      this.currentMorphPos = 0;
      this.pulseStrength = 0;

      this.rotY = 0;
      this.rotX = 0;
      this.lastTime = performance.now();
      this.animationId = null;

      this._resolveElements();
      this._bindEvents();

      loadThreeJS(
        () => {
          if (this.destroyed) return;
          const ok = this._initWebGL();
          if (!ok) this._init2DFallback();
          this._startLoop();
        },
        () => {
          if (this.destroyed) return;
          this._init2DFallback();
          this._startLoop();
        }
      );
    }

    /**
     * Uses existing .eclipse-aura / .eclipse-stage elements from HTML,
     * or creates them automatically if they were not added manually.
     */
    _resolveElements() {
      this.auraEl = this.container.querySelector('.eclipse-aura');
      if (!this.auraEl) {
        this.auraEl = document.createElement('div');
        this.auraEl.className = 'eclipse-aura';
        this.container.appendChild(this.auraEl);
      }

      this.stageEl = this.container.querySelector('.eclipse-stage');
      if (!this.stageEl) {
        this.stageEl = document.createElement('div');
        this.stageEl.className = 'eclipse-stage';
        this.container.appendChild(this.stageEl);
      }
    }

    /**
     * Triggers a harmonic shockwave ripple across the 3D particle field.
     */
    pulse() {
      this.pulseStrength = 1.0;
    }

    /**
     * Binds cursor parallax, window resize, and shockwave trigger on audit form submit.
     */
    _bindEvents() {
      this._onMouseMove = (e) => {
        this.pointerX = (e.clientX / Math.max(global.innerWidth, 1)) * 2 - 1;
        this.pointerY = (e.clientY / Math.max(global.innerHeight, 1)) * 2 - 1;
      };

      this._onMouseLeave = () => {
        this.pointerX = 0;
        this.pointerY = 0;
      };

      this._onResize = () => {
        if (this.camera && this.renderer) {
          const dpr = Math.min(global.devicePixelRatio || 1, 2);
          this.camera.aspect = global.innerWidth / Math.max(global.innerHeight, 1);
          this.camera.updateProjectionMatrix();
          this.renderer.setPixelRatio(dpr);
          this.renderer.setSize(global.innerWidth, global.innerHeight);
          if (this.mainMaterial) this.mainMaterial.uniforms.uPixelRatio.value = dpr;
          if (this.bokehMaterial) this.bokehMaterial.uniforms.uPixelRatio.value = dpr;
        }
        if (this.fallbackCanvas) {
          this.fallbackCanvas.width = global.innerWidth;
          this.fallbackCanvas.height = global.innerHeight;
        }
      };

      this._onFormSubmit = () => this.pulse();

      global.addEventListener('mousemove', this._onMouseMove, { passive: true });
      document.addEventListener('mouseleave', this._onMouseLeave, { passive: true });
      global.addEventListener('resize', this._onResize, { passive: true });

      // Trigger shockwave when the SEO + GEO Audit form (#f) is submitted
      this._formEl = document.getElementById('f');
      if (this._formEl) {
        this._formEl.addEventListener('submit', this._onFormSubmit);
      }
    }

    /**
     * Initializes the Three.js WebGL scene, 20,000-particle morphing geometry,
     * tri-layer monochrome optical glow shader, eclipse corona, and bokeh stardust.
     */
    _initWebGL() {
      const THREE = global.THREE;
      if (!THREE || !this.stageEl) return false;

      try {
        const dpr = Math.min(global.devicePixelRatio || 1, 2);
        this.scene = new THREE.Scene();

        this.camera = new THREE.PerspectiveCamera(
          42,
          global.innerWidth / Math.max(global.innerHeight, 1),
          0.1,
          100
        );
        // Pulled-back camera for compact, refined orb scale
        this.camera.position.set(0, 0, 6.45);

        this.renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(global.innerWidth, global.innerHeight);
        this.renderer.setClearColor(0x000000, 0);

        this.stageEl.innerHTML = '';
        this.stageEl.appendChild(this.renderer.domElement);

        // 1. In-scene volumetric monochrome eclipse corona
        const coreGlowGeo = new THREE.PlaneGeometry(4.6, 4.6);
        this.coreGlowMaterial = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uPulse: { value: 0 },
            uVelocity: { value: 0 },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform float uPulse;
            uniform float uVelocity;
            varying vec2 vUv;

            void main() {
              vec2 p = (vUv - 0.5) * 2.0;
              float r = length(p);
              float breathe = 1.0 + 0.06 * sin(uTime * 1.15) + uPulse * 0.24 + clamp(abs(uVelocity) * 0.008, 0.0, 0.2);

              float corona = exp(-pow((r - 0.44 * breathe) / 0.20, 2.0));
              float wideAura = exp(-r * r * 1.65 / breathe) * 0.42;
              float centerMask = smoothstep(0.12, 0.52, r);

              vec3 smokeSilver = vec3(0.18, 0.19, 0.22);
              vec3 pureWhite = vec3(0.84, 0.86, 0.90);
              vec3 col = mix(smokeSilver, pureWhite, corona * 0.82);

              float alpha = corona * 0.22 + wideAura * 0.12 * centerMask;
              gl_FragColor = vec4(col, alpha);
            }
          `,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        this.coreGlowMesh = new THREE.Mesh(coreGlowGeo, this.coreGlowMaterial);
        this.coreGlowMesh.position.set(0, 0, -0.6);
        this.scene.add(this.coreGlowMesh);

        // 2. 20,000 evenly distributed particles across 4 morph targets
        const PARTICLE_COUNT = 20000;
        const posSphere = new Float32Array(PARTICLE_COUNT * 3);
        const posCube = new Float32Array(PARTICLE_COUNT * 3);
        const posPlane = new Float32Array(PARTICLE_COUNT * 3);
        const posCylinder = new Float32Array(PARTICLE_COUNT * 3);
        const randomAttr = new Float32Array(PARTICLE_COUNT);

        const goldenAngle = Math.PI * (3 - Math.sqrt(5));
        const planeSide = Math.ceil(Math.sqrt(PARTICLE_COUNT));

        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const i3 = i * 3;
          const t = i / (PARTICLE_COUNT - 1);

          // Target 0: Fibonacci Sphere
          const y = 1 - t * 2;
          const r = Math.sqrt(Math.max(0, 1 - y * y));
          const theta = goldenAngle * i;
          const sphereRadius = 1.48;
          posSphere[i3] = Math.cos(theta) * r * sphereRadius;
          posSphere[i3 + 1] = y * sphereRadius;
          posSphere[i3 + 2] = Math.sin(theta) * r * sphereRadius;

          // Target 1: Precision Hollow Cube
          const face = i % 6;
          const u = (Math.random() - 0.5) * 2.25;
          const v = (Math.random() - 0.5) * 2.25;
          const half = 1.125;
          let cx = 0, cy = 0, cz = 0;
          if (face === 0) { cx = half; cy = u; cz = v; }
          else if (face === 1) { cx = -half; cy = u; cz = v; }
          else if (face === 2) { cx = u; cy = half; cz = v; }
          else if (face === 3) { cx = u; cy = -half; cz = v; }
          else if (face === 4) { cx = u; cy = v; cz = half; }
          else { cx = u; cy = v; cz = -half; }
          posCube[i3] = cx;
          posCube[i3 + 1] = cy;
          posCube[i3 + 2] = cz;

          // Target 2: Elastic Wave Plane
          const px = ((i % planeSide) / planeSide - 0.5) * 4.4;
          const pz = (Math.floor(i / planeSide) / planeSide - 0.5) * 3.4;
          const py = Math.sin(px * 1.4) * Math.cos(pz * 1.4) * 0.28;
          posPlane[i3] = px;
          posPlane[i3 + 1] = py;
          posPlane[i3 + 2] = pz;

          // Target 3: Helical Cylinder
          const cylAngle = t * Math.PI * 38.0 + (i % 7) * 0.9;
          const cylY = (t - 0.5) * 3.2;
          const cylR = 1.12 + Math.sin(cylY * 2.2) * 0.08;
          posCylinder[i3] = Math.cos(cylAngle) * cylR;
          posCylinder[i3 + 1] = cylY;
          posCylinder[i3 + 2] = Math.sin(cylAngle) * cylR;

          randomAttr[i] = Math.random();
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(posSphere, 3));
        geometry.setAttribute('aCube', new THREE.BufferAttribute(posCube, 3));
        geometry.setAttribute('aPlane', new THREE.BufferAttribute(posPlane, 3));
        geometry.setAttribute('aCylinder', new THREE.BufferAttribute(posCylinder, 3));
        geometry.setAttribute('aRandom', new THREE.BufferAttribute(randomAttr, 1));

        const vertexShader = `
          uniform float uTime;
          uniform float uMorph;
          uniform float uVelocity;
          uniform float uPulse;
          uniform float uPixelRatio;

          attribute vec3 aCube;
          attribute vec3 aPlane;
          attribute vec3 aCylinder;
          attribute float aRandom;

          varying float vCrest;
          varying float vFresnel;
          varying float vDepth;
          varying float vTwinkle;

          void main() {
            vec3 pos = position;
            if (uMorph <= 1.0) {
              pos = mix(position, aCube, smoothstep(0.0, 1.0, uMorph));
            } else if (uMorph <= 2.0) {
              pos = mix(aCube, aPlane, smoothstep(0.0, 1.0, uMorph - 1.0));
            } else {
              pos = mix(aPlane, aCylinder, smoothstep(0.0, 1.0, uMorph - 2.0));
            }

            vec3 dir = normalize(pos + vec3(0.0001));
            float speed = uTime * 0.85;
            float lobe1 = sin(dir.x * 4.2 + speed) * cos(dir.y * 4.2 - speed * 0.8) * sin(dir.z * 4.2 + speed * 0.6);
            float lobe2 = sin(dir.y * 6.5 - speed * 1.1) * cos(dir.z * 5.2 + speed * 0.7);
            float wave = lobe1 * 0.24 + lobe2 * 0.09;

            float morphWaveScale = 1.0 - 0.45 * smoothstep(0.4, 1.0, uMorph) * (1.0 - smoothstep(1.6, 2.2, uMorph));
            float velBoost = 1.0 + clamp(abs(uVelocity) * 0.012, 0.0, 0.65);
            float shock = sin(length(pos) * 5.8 - uTime * 8.5) * uPulse * 0.26;

            vec3 displaced = pos + dir * (wave * morphWaveScale * velBoost + shock);

            vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
            vec3 viewNormal = normalize(normalMatrix * dir);
            vec3 viewDir = normalize(-mvPosition.xyz);
            vFresnel = pow(1.0 - clamp(abs(dot(viewNormal, viewDir)), 0.0, 1.0), 1.55);

            vCrest = clamp((wave + 0.30) / 0.60, 0.0, 1.0);
            vDepth = clamp((-mvPosition.z - 4.75) / 3.3, 0.0, 1.0);
            vTwinkle = 0.80 + 0.20 * sin(uTime * (2.0 + aRandom * 2.6) + aRandom * 31.4);

            gl_Position = projectionMatrix * mvPosition;

            float glowWeight = vCrest * 0.48 + vFresnel * 0.70;
            float baseSize = mix(13.0, 29.0, aRandom) * (0.85 + 0.55 * glowWeight + uPulse * 0.28);
            gl_PointSize = baseSize * uPixelRatio * (1.0 / max(-mvPosition.z, 1.2));
          }
        `;

        const fragmentShader = `
          uniform float uPulse;

          varying float vCrest;
          varying float vFresnel;
          varying float vDepth;
          varying float vTwinkle;

          void main() {
            vec2 uv = gl_PointCoord - vec2(0.5);
            float dist = length(uv);
            if (dist > 0.5) discard;

            float core = exp(-dist * dist * 46.0);
            float midBloom = exp(-dist * dist * 10.5) * 0.62;
            float outerHalo = exp(-dist * dist * 3.8) * 0.24;
            float intensity = (core + midBloom + outerHalo) * vTwinkle;

            vec3 pitchVoid     = vec3(0.02, 0.02, 0.025);
            vec3 charcoal      = vec3(0.18, 0.19, 0.21);
            vec3 glowingSilver = vec3(0.68, 0.70, 0.74);
            vec3 brightWhite   = vec3(0.94, 0.95, 0.98);
            vec3 hotCore       = vec3(1.00, 1.00, 1.00);

            float highlight = clamp(pow(vCrest, 1.35) * 0.62 + vFresnel * 0.92 + uPulse * 0.30, 0.0, 1.0);
            vec3 col = mix(pitchVoid, charcoal, smoothstep(0.06, 0.38, highlight));
            col = mix(col, glowingSilver, smoothstep(0.30, 0.72, highlight));
            col = mix(col, brightWhite, smoothstep(0.62, 0.94, highlight));
            col = mix(col, hotCore, core * smoothstep(0.24, 0.90, highlight));

            float depthFade = mix(1.0, 0.22, vDepth);
            float valleyDim = mix(0.26, 1.0, smoothstep(0.05, 0.58, highlight));
            float alpha = intensity * depthFade * valleyDim * 0.78;

            gl_FragColor = vec4(col, alpha);
          }
        `;

        this.mainMaterial = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uMorph: { value: 0 },
            uVelocity: { value: 0 },
            uPulse: { value: 0 },
            uPixelRatio: { value: dpr },
          },
          vertexShader,
          fragmentShader,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });

        this.mainPoints = new THREE.Points(geometry, this.mainMaterial);
        this.scene.add(this.mainPoints);

        // 3. Drifting monochrome bokeh stardust around outer edges
        const BOKEH_COUNT = 180; // Increased from 54 to 180 for more coverage
        const bokehPos = new Float32Array(BOKEH_COUNT * 3);
        const bokehRand = new Float32Array(BOKEH_COUNT);
        for (let i = 0; i < BOKEH_COUNT; i++) {
          // Distribute particles more evenly, including corners
          const angle = Math.random() * Math.PI * 2;
          const isCorner = Math.random() < 0.3; // 30% in corners
          const radius = isCorner ? (2.8 + Math.random() * 1.5) : (1.9 + Math.random() * 2.8);
          
          bokehPos[i * 3] = Math.cos(angle) * radius;
          bokehPos[i * 3 + 1] = (Math.random() - 0.5) * 5.5; // Increased vertical spread
          bokehPos[i * 3 + 2] = (Math.random() - 0.5) * 3.2 - 0.4; // Increased depth
          bokehRand[i] = Math.random();
        }

        const bokehGeo = new THREE.BufferGeometry();
        bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
        bokehGeo.setAttribute('aRandom', new THREE.BufferAttribute(bokehRand, 1));

        this.bokehMaterial = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: dpr },
          },
          vertexShader: `
            uniform float uTime;
            uniform float uPixelRatio;
            attribute float aRandom;
            varying float vAlpha;
            varying float vRand;
            void main() {
              vec3 p = position;
              p.y += sin(uTime * (0.35 + aRandom * 0.4) + aRandom * 12.0) * 0.22;
              p.x += cos(uTime * (0.28 + aRandom * 0.3) + aRandom * 9.0) * 0.18;
              vec4 mv = modelViewMatrix * vec4(p, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = mix(20.0, 52.0, aRandom) * uPixelRatio * (1.0 / max(-mv.z, 1.5));
              vAlpha = 0.32 + 0.48 * sin(uTime * 1.15 + aRandom * 20.0);
              vRand = aRandom;
            }
          `,
          fragmentShader: `
            varying float vAlpha;
            varying float vRand;
            void main() {
              vec2 uv = gl_PointCoord - vec2(0.5);
              float d = length(uv);
              if (d > 0.5) discard;
              float core = exp(-d * d * 32.0);
              float halo = exp(-d * d * 6.0) * 0.62;
              vec3 col = mix(vec3(0.42, 0.44, 0.48), vec3(0.92, 0.94, 0.96), vRand * 0.6 + core * 0.4);
              gl_FragColor = vec4(col, (core + halo) * vAlpha * 0.56);
            }
          `,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });

        this.bokehPoints = new THREE.Points(bokehGeo, this.bokehMaterial);
        this.scene.add(this.bokehPoints);

        return true;
      } catch (err) {
        console.warn('EclipseBackground WebGL init failed, activating 2D fallback:', err);
        return false;
      }
    }

    /**
     * Graceful 2D canvas fallback if WebGL or Three.js is unavailable.
     */
    _init2DFallback() {
      if (!this.stageEl) return;
      const canvas = document.createElement('canvas');
      canvas.width = global.innerWidth;
      canvas.height = global.innerHeight;
      this.stageEl.innerHTML = '';
      this.stageEl.appendChild(canvas);
      this.fallbackCanvas = canvas;

      const ctx = canvas.getContext('2d');
      const count = 900;
      const pts = [];
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const y = 1 - t * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        pts.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r });
      }

      this.fallback2D = (time, rotY, rotX) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const cx = canvas.width * 0.5;
        const cy = canvas.height * 0.5;
        const scale = Math.min(canvas.width, canvas.height) * 0.21;
        const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
        const cosX = Math.cos(rotX), sinX = Math.sin(rotX);

        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const wave = 1 + 0.14 * Math.sin(p.x * 4 + time) * Math.cos(p.y * 4 - time);
          const x = p.x * wave;
          const y = p.y * wave;
          const z = p.z * wave;

          const x1 = x * cosY - z * sinY;
          const z1 = z * cosY + x * sinY;
          const y2 = y * cosX - z1 * sinX;
          const z2 = z1 * cosX + y * sinX;

          const perspective = 3.2 / (3.2 - z2);
          const sx = cx + x1 * scale * perspective;
          const sy = cy + y2 * scale * perspective;
          const alpha = clamp((z2 + 1.3) * 0.38, 0.08, 0.85);

          ctx.fillStyle = `rgba(210, 212, 220, ${alpha * 0.58})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5 * perspective, 0, Math.PI * 2);
          ctx.fill();
        }
      };
    }

    /**
     * Starts the requestAnimationFrame loop coupled to page scroll and pointer movement.
     */
    _startLoop() {
      this.lastTime = performance.now();
      const tick = (now) => {
        if (this.destroyed) return;
        this.animationId = requestAnimationFrame(tick);

        const dt = Math.min((now - this.lastTime) / 1000, 0.05);
        this.lastTime = now;
        const elapsed = now * 0.001;

        // Scroll velocity & morph progress across the page
        const scrollY = global.scrollY || 0;
        const rawVelocity = scrollY - this.prevScrollY;
        this.prevScrollY = scrollY;
        this.scrollVelocity = lerp(this.scrollVelocity, rawVelocity, 0.12);

        const maxScroll = Math.max(1, document.documentElement.scrollHeight - global.innerHeight);
        const scrollProgress = clamp(scrollY / maxScroll, 0, 1);
        this.targetMorphPos = scrollProgress * 3.0;

        this.currentMorphPos = lerp(this.currentMorphPos, this.targetMorphPos, 0.075);
        this.smoothPointerX = lerp(this.smoothPointerX, this.pointerX, 0.06);
        this.smoothPointerY = lerp(this.smoothPointerY, this.pointerY, 0.06);
        this.pulseStrength = lerp(this.pulseStrength, 0, 0.055);

        const velocitySpin = clamp(this.scrollVelocity * 0.0045, -0.18, 0.18);
        this.rotY += dt * 0.24 + velocitySpin;
        this.rotX = lerp(this.rotX, this.smoothPointerY * 0.32 + Math.sin(elapsed * 0.35) * 0.08, 0.06);

        if (this.renderer && this.scene && this.camera && this.mainPoints && this.mainMaterial) {
          this.mainMaterial.uniforms.uTime.value = elapsed;
          this.mainMaterial.uniforms.uMorph.value = this.currentMorphPos;
          this.mainMaterial.uniforms.uVelocity.value = this.scrollVelocity;
          this.mainMaterial.uniforms.uPulse.value = this.pulseStrength;

          this.mainPoints.rotation.y = this.rotY + this.smoothPointerX * 0.35;
          this.mainPoints.rotation.x = this.rotX;

          if (this.coreGlowMaterial) {
            this.coreGlowMaterial.uniforms.uTime.value = elapsed;
            this.coreGlowMaterial.uniforms.uPulse.value = this.pulseStrength;
            this.coreGlowMaterial.uniforms.uVelocity.value = this.scrollVelocity;
          }

          if (this.bokehMaterial && this.bokehPoints) {
            this.bokehMaterial.uniforms.uTime.value = elapsed;
            this.bokehPoints.rotation.y = this.rotY * 0.22;
          }

          this.renderer.render(this.scene, this.camera);
        } else if (this.fallback2D) {
          this.fallback2D(elapsed, this.rotY + this.smoothPointerX * 0.35, this.rotX);
        }
      };

      this.animationId = requestAnimationFrame(tick);
    }

    /**
     * Cleans up animation frame, event listeners, and WebGL resources.
     */
    destroy() {
      this.destroyed = true;
      if (this.animationId) {
        cancelAnimationFrame(this.animationId);
        this.animationId = null;
      }
      global.removeEventListener('mousemove', this._onMouseMove);
      document.removeEventListener('mouseleave', this._onMouseLeave);
      global.removeEventListener('resize', this._onResize);
      if (this._formEl) {
        this._formEl.removeEventListener('submit', this._onFormSubmit);
      }
      if (this.renderer) {
        this.renderer.dispose();
        this.renderer = null;
      }
      if (this.stageEl) {
        this.stageEl.innerHTML = '';
      }
    }
  }

  global.EclipseBackground = EclipseBackground;
})(typeof window !== 'undefined' ? window : this);
