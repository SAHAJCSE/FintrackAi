import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Pre-allocated module-level math helpers (zero GC inside animation loop)
const _dummy = new THREE.Object3D();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

const MAX_STATIC_COINS = 64;
const MAX_STATIC_BILLS = 7;
const MAX_FALLING_COINS = 14;
const MAX_CONFETTI = 42;

function detectSoftwareGl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createCoinFaceTexture(symbol = '$', maxAniso = 4) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Rich brushed radial gold background
  const grad = ctx.createRadialGradient(size * 0.42, size * 0.38, 12, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0, '#fff2ad');
  grad.addColorStop(0.35, '#f2c14e');
  grad.addColorStop(0.75, '#c98e1e');
  grad.addColorStop(1, '#9e6810');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric lathe rings
  ctx.strokeStyle = 'rgba(255, 245, 200, 0.22)';
  ctx.lineWidth = 2;
  for (let r = 24; r < 118; r += 9) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer raised rim
  ctx.strokeStyle = '#ffeb9a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 112, 0, Math.PI * 2);
  ctx.stroke();

  // Inner engraved ring
  ctx.strokeStyle = 'rgba(110, 68, 8, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 92, 0, Math.PI * 2);
  ctx.stroke();

  // Embossed symbol shadow + highlight
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 112px Georgia, serif';
  ctx.fillStyle = 'rgba(104, 62, 6, 0.6)';
  ctx.fillText(symbol, size / 2 + 3, size / 2 + 5);
  ctx.fillStyle = '#ffe994';
  ctx.fillText(symbol, size / 2, size / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBanknoteTexture(currency = 'INR', maxAniso = 4) {
  const w = 512;
  const h = 224;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Cream engraved base
  ctx.fillStyle = '#e7ecd8';
  ctx.fillRect(0, 0, w, h);

  // Subtle green vignette
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, 'rgba(98, 128, 92, 0.25)');
  bg.addColorStop(0.5, 'rgba(235, 240, 222, 0.1)');
  bg.addColorStop(1, 'rgba(78, 108, 76, 0.28)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Outer dark sage border
  ctx.strokeStyle = '#38513c';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Inner ornamental border
  ctx.strokeStyle = '#5c785f';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 4]);
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.setLineDash([]);

  // Center medallion oval
  ctx.fillStyle = '#cbd8bc';
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, 76, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3c5540';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Horizontal fine engraving lines
  ctx.strokeStyle = 'rgba(56, 81, 60, 0.14)';
  ctx.lineWidth = 1.5;
  for (let y = 38; y < h - 38; y += 8) {
    ctx.beginPath();
    ctx.moveTo(34, y);
    ctx.lineTo(w - 34, y);
    ctx.stroke();
  }

  const label = currency === 'USD' ? '100' : currency === 'EUR' ? '50' : currency === 'GBP' ? '50' : '500';
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '₹';

  // Corner denominations
  ctx.fillStyle = '#2d4530';
  ctx.font = '800 32px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${sym}${label}`, 40, 36);
  ctx.textAlign = 'right';
  ctx.fillText(`${sym}${label}`, w - 40, 36);
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'left';
  ctx.fillText(label, 40, h - 36);
  ctx.textAlign = 'right';
  ctx.fillText(label, w - 40, h - 36);

  // Center mark
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 54px Georgia, serif';
  ctx.fillStyle = '#2a402d';
  ctx.fillText(sym, w / 2, h / 2 - 2);
  ctx.font = '700 13px sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText('SAVINGS NOTE', w / 2, h / 2 + 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(30, 26, 20, 0.28)');
  grad.addColorStop(0.5, 'rgba(30, 26, 20, 0.12)');
  grad.addColorStop(1, 'rgba(30, 26, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function createCurvedBillGeometry(seed = 1) {
  const geo = new THREE.PlaneGeometry(1.18, 0.56, 16, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const wave =
      Math.sin(x * 3.4 + seed) * 0.11 +
      Math.cos(x * 1.9 - seed * 0.6) * 0.06 +
      Math.sin(y * 4.5 + seed) * 0.025;
    pos.setZ(i, wave);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildGlassJarProfile() {
  // LatheGeometry profile from bottom-center outward, up shoulder, neck, and lip
  return [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.68, 0.0),
    new THREE.Vector2(0.92, 0.06),
    new THREE.Vector2(1.06, 0.24),
    new THREE.Vector2(1.10, 0.52),
    new THREE.Vector2(1.10, 1.58),
    new THREE.Vector2(1.05, 1.88),
    new THREE.Vector2(0.91, 2.08),
    new THREE.Vector2(0.80, 2.22),
    new THREE.Vector2(0.79, 2.52),
    new THREE.Vector2(0.84, 2.59),
    new THREE.Vector2(0.80, 2.66),
    new THREE.Vector2(0.72, 2.65),
    new THREE.Vector2(0.71, 2.52),
    new THREE.Vector2(0.72, 2.24),
    new THREE.Vector2(0.96, 1.84),
    new THREE.Vector2(1.00, 1.56),
    new THREE.Vector2(1.00, 0.52),
    new THREE.Vector2(0.94, 0.28),
    new THREE.Vector2(0.74, 0.16),
    new THREE.Vector2(0.0, 0.15),
  ];
}

function playCoinClink(isComplete = false) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const freqs = isComplete ? [1046.5, 1318.5, 1568.0, 2093.0] : [1880, 2460, 3120];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isComplete ? 'triangle' : 'sine';
      const t0 = now + i * (isComplete ? 0.08 : 0.045);
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * (isComplete ? 1.0 : 0.96), t0 + 0.35);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(isComplete ? 0.085 : 0.045, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (isComplete ? 0.55 : 0.28));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + (isComplete ? 0.6 : 0.32));
    });
    window.setTimeout(() => {
      ctx.close?.().catch?.(() => {});
    }, 900);
  } catch {
    // Audio silently optional
  }
}

export default function MoneyJar3D({
  progress = 0, // 0..1
  currency = 'INR',
  theme = 'light',
  depositPulse = 0, // increment to trigger coin/bill drop animation
  celebratePulse = 0, // increment to burst confetti celebration
  soundEnabled = true,
  className = '',
}) {
  const mountRef = useRef(null);
  const progressRef = useRef(Math.max(0, Math.min(1, progress)));
  const lastDepositRef = useRef(depositPulse);
  const lastCelebrateRef = useRef(celebratePulse);
  const themeRef = useRef(theme);
  const soundRef = useRef(soundEnabled);
  const triggerDepositFnRef = useRef(null);
  const triggerCelebrateFnRef = useRef(null);
  const updateBgFnRef = useRef(null);

  useEffect(() => {
    progressRef.current = Math.max(0, Math.min(1, Number(progress) || 0));
  }, [progress]);

  useEffect(() => {
    themeRef.current = theme;
    updateBgFnRef.current?.(theme);
  }, [theme]);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (depositPulse > lastDepositRef.current) {
      lastDepositRef.current = depositPulse;
      triggerDepositFnRef.current?.();
      if (soundRef.current) {
        playCoinClink(progressRef.current >= 1);
      }
    }
  }, [depositPulse]);

  useEffect(() => {
    if (celebratePulse > lastCelebrateRef.current) {
      lastCelebrateRef.current = celebratePulse;
      triggerCelebrateFnRef.current?.();
      if (soundRef.current) {
        playCoinClink(true);
      }
    }
  }, [celebratePulse]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(240, container.clientWidth || 360);
    const height = Math.max(240, container.clientHeight || 340);

    const scene = new THREE.Scene();
    const applyThemeColors = (mode) => {
      const isDark = mode === 'dark';
      scene.background = null; // transparent to match smooth container background
      shadowPlaneMat.opacity = isDark ? 0.55 : 0.34;
    };

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 2.05, 6.6);
    camera.lookAt(0, 1.32, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '₹';

    // Studio Environment Map (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Balanced 3-Point Warm/Cool Studio Lighting
    const hemi = new THREE.HemisphereLight(0xf6f8ff, 0x9b825d, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 2.15);
    keyLight.position.set(3.8, 6.2, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9ecff, 1.25);
    rimLight.position.set(-4.2, 4.0, -3.5);
    scene.add(rimLight);

    const bounceLight = new THREE.DirectionalLight(0xffdca3, 0.65);
    bounceLight.position.set(-2.5, 0.8, 3.8);
    scene.add(bounceLight);

    // Root Pivot Group (bottom-center grounded)
    const jarRig = new THREE.Group();
    scene.add(jarRig);

    // Contact shadow plane directly under jar
    const shadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(3.4, 3.4);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: themeRef.current === 'dark' ? 0.55 : 0.34,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.02;
    shadowPlane.renderOrder = 0;
    scene.add(shadowPlane);

    applyThemeColors(themeRef.current);
    updateBgFnRef.current = applyThemeColors;

    // ─── Procedural Textures ──────────────────────────────────────────────
    const coinFaceTex = createCoinFaceTexture(sym, maxAniso);
    const billTex = createBanknoteTexture(currency, maxAniso);

    // ─── Gold Coin InstancedMesh (Static Filled Pile) ────────────────────
    const coinGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.058, 28, 1);
    const coinEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      metalness: 0.94,
      roughness: 0.22,
    });
    const coinFaceMat = new THREE.MeshStandardMaterial({
      map: coinFaceTex,
      metalness: 0.9,
      roughness: 0.19,
    });
    const coinMaterials = [coinEdgeMat, coinFaceMat, coinFaceMat];

    const coinsMesh = new THREE.InstancedMesh(coinGeo, coinMaterials, MAX_STATIC_COINS);
    coinsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    coinsMesh.renderOrder = 2;
    coinsMesh.frustumCulled = false;

    const rand = seededRandom(4271);
    const coinSlots = [];
    for (let i = 0; i < MAX_STATIC_COINS; i++) {
      // Spiral organic stacking inside radius 0.08..0.76, y 0.22..1.98
      const frac = i / (MAX_STATIC_COINS - 1);
      const y = 0.22 + frac * 1.72;
      const radialMax = y > 1.65 ? 0.56 : 0.72;
      const angle = i * 2.39996 + (rand() - 0.5) * 0.45;
      const r = Math.sqrt(rand()) * radialMax;
      const tiltX = (rand() - 0.5) * 1.15;
      const tiltZ = (rand() - 0.5) * 1.15;
      const scale = 0.88 + rand() * 0.22;
      coinSlots.push({
        x: Math.cos(angle) * r,
        y,
        z: Math.sin(angle) * r,
        rx: tiltX,
        ry: rand() * Math.PI * 2,
        rz: tiltZ,
        scale,
      });
      // Subtle warm metallic brightness variation (near white so gold albedo stays radiant)
      _color.setHSL(0.11 + (rand() - 0.5) * 0.015, 0.22, 0.90 + (rand() - 0.5) * 0.10);
      coinsMesh.setColorAt(i, _color);
    }
    if (coinsMesh.instanceColor) coinsMesh.instanceColor.needsUpdate = true;
    jarRig.add(coinsMesh);

    // ─── Folded Currency Banknotes Inside Jar ────────────────────────────
    const billMat = new THREE.MeshStandardMaterial({
      map: billTex,
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const billMeshes = [];
    const billConfigs = [
      { x: 0.22, y: 0.78, z: 0.16, rx: 0.28, ry: 0.45, rz: 0.55, s: 0.92, showAt: 0.12 },
      { x: -0.28, y: 0.92, z: -0.1, rx: -0.35, ry: -0.8, rz: -0.45, s: 0.88, showAt: 0.25 },
      { x: 0.08, y: 1.24, z: -0.28, rx: 0.52, ry: 1.1, rz: 0.28, s: 0.9, showAt: 0.42 },
      { x: -0.32, y: 1.38, z: 0.25, rx: -0.25, ry: 0.35, rz: -0.7, s: 0.86, showAt: 0.55 },
      { x: 0.34, y: 1.62, z: 0.22, rx: 0.42, ry: -0.6, rz: 0.82, s: 0.9, showAt: 0.72 },
      { x: -0.12, y: 1.98, z: 0.18, rx: 0.18, ry: 0.9, rz: 1.12, s: 0.88, showAt: 0.88 },
      { x: 0.24, y: 2.26, z: -0.08, rx: -0.22, ry: -0.4, rz: 1.24, s: 0.92, showAt: 0.98 },
    ];
    billConfigs.forEach((cfg, idx) => {
      const geo = createCurvedBillGeometry(idx * 1.7 + 0.5);
      const m = new THREE.Mesh(geo, billMat);
      m.position.set(cfg.x, cfg.y, cfg.z);
      m.rotation.set(cfg.rx, cfg.ry, cfg.rz);
      m.scale.setScalar(0);
      m.renderOrder = 3;
      billMeshes.push({ mesh: m, cfg, curScale: 0 });
      jarRig.add(m);
    });

    // ─── Falling Deposit Coins Pool ──────────────────────────────────────
    const fallingCoins = [];
    for (let i = 0; i < MAX_FALLING_COINS; i++) {
      const m = new THREE.Mesh(coinGeo, coinMaterials);
      m.visible = false;
      m.renderOrder = 3;
      jarRig.add(m);
      fallingCoins.push({
        mesh: m,
        active: false,
        x: 0,
        y: 4,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        targetY: 1.0,
        life: 0,
        bounces: 0,
      });
    }

    // ─── Falling Deposit Bill ────────────────────────────────────────────
    const fallingBillGeo = createCurvedBillGeometry(9.2);
    const fallingBill = new THREE.Mesh(fallingBillGeo, billMat);
    fallingBill.visible = false;
    fallingBill.renderOrder = 3;
    jarRig.add(fallingBill);
    const billDropState = {
      active: false,
      y: 4.5,
      vy: 0,
      x: 0,
      z: 0,
      ry: 0,
      life: 0,
      targetY: 1.2,
    };

    // ─── Sculpted Glass Mason Jar (Primary Body + Threaded Rim Rings) ────
    const jarGeo = new THREE.LatheGeometry(buildGlassJarProfile(), 48);
    jarGeo.computeVertexNormals();

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.06,
      roughness: 0.05,
      transparent: true,
      opacity: 0.19,
      ior: 1.52,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.9,
      specularIntensity: 1.0,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const jarMesh = new THREE.Mesh(jarGeo, glassMat);
    jarMesh.renderOrder = 5;
    jarRig.add(jarMesh);

    // Subtle thickened glass rim highlights & screw threads
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.08,
      roughness: 0.08,
      transparent: true,
      opacity: 0.52,
      clearcoat: 1.0,
      depthWrite: false,
    });

    const threadYs = [2.29, 2.39, 2.49];
    threadYs.forEach((ty, idx) => {
      const rGeo = new THREE.TorusGeometry(0.815, 0.022, 12, 48);
      const ring = new THREE.Mesh(rGeo, rimMat);
      ring.rotation.x = Math.PI / 2 + (idx - 1) * 0.025;
      ring.position.y = ty;
      ring.renderOrder = 6;
      jarRig.add(ring);
    });

    // Bottom thick glass base ring accent
    const baseRingGeo = new THREE.TorusGeometry(0.95, 0.04, 14, 48);
    const baseRing = new THREE.Mesh(baseRingGeo, rimMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.14;
    baseRing.renderOrder = 6;
    jarRig.add(baseRing);

    // Crisp specular glass streak strip on front-left side
    const sheenGeo = new THREE.CylinderGeometry(1.112, 1.112, 1.02, 24, 1, true, -0.58, 0.18);
    const sheenMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const sheenMesh = new THREE.Mesh(sheenGeo, sheenMat);
    sheenMesh.position.y = 1.04;
    sheenMesh.renderOrder = 7;
    jarRig.add(sheenMesh);

    // ─── 3D Celebration Confetti & Gold Sparkles ─────────────────────────
    const confettiGeo = new THREE.PlaneGeometry(0.14, 0.06);
    const confettiMat = new THREE.MeshStandardMaterial({
      color: 0xf4c44e,
      metalness: 0.72,
      roughness: 0.28,
      side: THREE.DoubleSide,
    });
    const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, MAX_CONFETTI);
    confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    confettiMesh.frustumCulled = false;
    confettiMesh.renderOrder = 8;
    const confettiColors = [0xf5be38, 0xffe48f, 0xd89a22, 0x34d399, 0xfff5d6];
    const confettiParticles = [];
    for (let i = 0; i < MAX_CONFETTI; i++) {
      _color.setHex(confettiColors[i % confettiColors.length]);
      confettiMesh.setColorAt(i, _color);
      confettiParticles.push({
        active: false,
        x: 0, y: 2.2, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        life: 0, maxLife: 2.4,
        scale: 1,
      });
    }
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
    scene.add(confettiMesh);

    // ─── Animation State ─────────────────────────────────────────────────
    let displayedFill = progressRef.current;
    let jarRotY = -0.22;
    let jarRotX = 0.08;
    let targetRotY = -0.22;
    let targetRotX = 0.08;
    let velY = 0;
    let jarTiltZ = 0;
    let jarBounceY = 0;
    let jarScalePulse = 0;
    let idleTime = 0;
    let celebrateCooldown = 0;

    // ─── Trigger Functions ───────────────────────────────────────────────
    const spawnConfettiBurst = () => {
      confettiParticles.forEach((p, idx) => {
        const angle = (idx / MAX_CONFETTI) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = 1.6 + Math.random() * 2.4;
        p.active = true;
        p.x = Math.cos(angle) * 0.3;
        p.y = 2.45 + Math.random() * 0.25;
        p.z = Math.sin(angle) * 0.3;
        p.vx = Math.cos(angle) * speed * 0.85;
        p.vy = 1.9 + Math.random() * 2.4;
        p.vz = Math.sin(angle) * speed * 0.65;
        p.rx = Math.random() * Math.PI;
        p.ry = Math.random() * Math.PI;
        p.rz = Math.random() * Math.PI;
        p.vrx = (Math.random() - 0.5) * 9;
        p.vry = (Math.random() - 0.5) * 9;
        p.vrz = (Math.random() - 0.5) * 9;
        p.life = 0;
        p.maxLife = 2.1 + Math.random() * 1.1;
        p.scale = 0.85 + Math.random() * 0.65;
      });
    };

    const spawnDepositDrop = () => {
      const targetLevelY = Math.min(2.05, 0.28 + progressRef.current * 1.7);
      let spawned = 0;
      for (let i = 0; i < fallingCoins.length && spawned < 7; i++) {
        const fc = fallingCoins[i];
        if (!fc.active) {
          fc.active = true;
          fc.x = (Math.random() - 0.5) * 0.55;
          fc.y = 3.5 + spawned * 0.26 + Math.random() * 0.15;
          fc.z = (Math.random() - 0.5) * 0.5;
          fc.vx = (Math.random() - 0.5) * 0.35;
          fc.vy = -0.6 - Math.random() * 0.8;
          fc.vz = (Math.random() - 0.5) * 0.35;
          fc.rx = Math.random() * Math.PI;
          fc.ry = Math.random() * Math.PI;
          fc.rz = Math.random() * Math.PI;
          fc.vrx = (Math.random() - 0.5) * 12;
          fc.vry = (Math.random() - 0.5) * 10;
          fc.vrz = (Math.random() - 0.5) * 12;
          fc.targetY = targetLevelY + (Math.random() - 0.5) * 0.12;
          fc.life = 0;
          fc.bounces = 0;
          fc.mesh.visible = true;
          spawned++;
        }
      }
      // Also drop a folded banknote
      billDropState.active = true;
      billDropState.y = 3.85;
      billDropState.vy = -0.8;
      billDropState.x = (Math.random() - 0.5) * 0.24;
      billDropState.z = (Math.random() - 0.5) * 0.22;
      billDropState.ry = Math.random() * Math.PI;
      billDropState.targetY = Math.min(2.15, targetLevelY + 0.18);
      billDropState.life = 0;
      fallingBill.visible = true;

      // Subtle jar bounce/jiggle
      jarBounceY = -0.14;
      jarScalePulse = 0.045;
      jarTiltZ = (Math.random() > 0.5 ? 1 : -1) * 0.08;

      if (progressRef.current >= 1) {
        spawnConfettiBurst();
      }
    };

    triggerDepositFnRef.current = spawnDepositDrop;
    triggerCelebrateFnRef.current = spawnConfettiBurst;

    // ─── Pointer Drag-to-Rotate Controls ─────────────────────────────────
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const domEl = renderer.domElement;
    domEl.style.cursor = 'grab';
    domEl.style.touchAction = 'pan-y';

    const onPointerDown = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      velY = 0;
      domEl.style.cursor = 'grabbing';
      try {
        domEl.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRotY += dx * 0.011;
      velY = dx * 0.011;
      targetRotX = THREE.MathUtils.clamp(targetRotX + dy * 0.0055, -0.28, 0.42);
    };
    const onPointerUp = (e) => {
      dragging = false;
      domEl.style.cursor = 'grab';
      try {
        domEl.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    // ─── Resize Observer ─────────────────────────────────────────────────
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth || 360);
      const h = Math.max(240, container.clientHeight || 340);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObs?.observe(container);
    window.addEventListener('resize', handleResize);

    // Trigger initial subtle celebration if already at 100%
    if (progressRef.current >= 1) {
      spawnConfettiBurst();
      celebrateCooldown = 5.5;
    }

    // ─── Animation Loop (with software-WebGL pacing) ─────────────────────
    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();

    function afterDraw(cb) {
      const gl = renderer.getContext();
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      idleTime += dt;

      // Smooth inertial rotation + gentle idle sway
      if (!dragging) {
        targetRotY += velY;
        velY *= Math.pow(0.05, dt);
        targetRotY += Math.sin(idleTime * 0.55) * 0.00075;
      }
      jarRotY = THREE.MathUtils.damp(jarRotY, targetRotY, 8, dt);
      jarRotX = THREE.MathUtils.damp(jarRotX, targetRotX, 8, dt);
      jarTiltZ = THREE.MathUtils.damp(jarTiltZ, Math.sin(idleTime * 0.9) * 0.018, 6, dt);
      jarBounceY = THREE.MathUtils.damp(jarBounceY, 0, 10, dt);
      jarScalePulse = THREE.MathUtils.damp(jarScalePulse, 0, 10, dt);

      jarRig.rotation.set(jarRotX, jarRotY, jarTiltZ);
      jarRig.position.y = jarBounceY + Math.sin(idleTime * 1.35) * 0.025;
      const s = 1 + jarScalePulse;
      jarRig.scale.set(s, 1 - jarScalePulse * 0.55, s);

      // Smoothly animate fill level
      displayedFill = THREE.MathUtils.damp(displayedFill, progressRef.current, 4.5, dt);
      const visibleCoins = Math.round(displayedFill * MAX_STATIC_COINS);

      for (let i = 0; i < MAX_STATIC_COINS; i++) {
        const slot = coinSlots[i];
        const activeScale = i < visibleCoins ? slot.scale : 0;
        _dummy.position.set(slot.x, slot.y, slot.z);
        _euler.set(slot.rx, slot.ry, slot.rz);
        _quat.setFromEuler(_euler);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.setScalar(activeScale);
        _dummy.updateMatrix();
        coinsMesh.setMatrixAt(i, _dummy.matrix);
      }
      coinsMesh.instanceMatrix.needsUpdate = true;

      // Update folded banknotes inside jar
      billMeshes.forEach(({ mesh, cfg }, idx) => {
        const targetS = displayedFill >= cfg.showAt ? cfg.s : 0;
        const cur = billMeshes[idx].curScale;
        const next = THREE.MathUtils.damp(cur, targetS, 6, dt);
        billMeshes[idx].curScale = next;
        mesh.scale.setScalar(next);
        mesh.visible = next > 0.01;
      });

      // Animate falling deposit coins
      for (let i = 0; i < fallingCoins.length; i++) {
        const fc = fallingCoins[i];
        if (!fc.active) continue;
        fc.life += dt;
        fc.vy -= 9.8 * dt;
        fc.x += fc.vx * dt;
        fc.y += fc.vy * dt;
        fc.z += fc.vz * dt;
        fc.rx += fc.vrx * dt;
        fc.ry += fc.vry * dt;
        fc.rz += fc.vrz * dt;

        // Keep coin inside jar cylinder
        const rad = Math.hypot(fc.x, fc.z);
        if (rad > 0.62 && fc.y < 2.2) {
          const clampR = 0.62 / rad;
          fc.x *= clampR;
          fc.z *= clampR;
          fc.vx *= -0.45;
          fc.vz *= -0.45;
        }

        if (fc.y <= fc.targetY) {
          fc.y = fc.targetY;
          if (fc.bounces < 2 && Math.abs(fc.vy) > 0.8) {
            fc.vy = -fc.vy * 0.36;
            fc.bounces++;
            jarBounceY = Math.min(jarBounceY, -0.05);
          } else {
            fc.vy = 0;
            fc.vx *= 0.8;
            fc.vz *= 0.8;
            fc.vrx *= 0.8;
            fc.vry *= 0.8;
            fc.vrz *= 0.8;
          }
        }

        fc.mesh.position.set(fc.x, fc.y, fc.z);
        fc.mesh.rotation.set(fc.rx, fc.ry, fc.rz);

        if (fc.life > 1.35) {
          fc.active = false;
          fc.mesh.visible = false;
        }
      }

      // Animate falling banknote
      if (billDropState.active) {
        billDropState.life += dt;
        billDropState.vy -= 3.2 * dt;
        billDropState.vy = Math.max(billDropState.vy, -2.1);
        billDropState.y += billDropState.vy * dt;
        const sway = Math.sin(billDropState.life * 6.5) * 0.16;
        if (billDropState.y <= billDropState.targetY) {
          billDropState.y = billDropState.targetY;
          billDropState.vy = 0;
        }
        fallingBill.position.set(billDropState.x + sway, billDropState.y, billDropState.z);
        fallingBill.rotation.set(Math.sin(billDropState.life * 4) * 0.35, billDropState.ry + billDropState.life * 0.7, 0.35 + sway * 1.4);
        if (billDropState.life > 1.55) {
          billDropState.active = false;
          fallingBill.visible = false;
        }
      }

      // Subtle periodic confetti shimmer when goal is 100% completed
      if (progressRef.current >= 1) {
        celebrateCooldown -= dt;
        if (celebrateCooldown <= 0) {
          spawnConfettiBurst();
          celebrateCooldown = 6.5;
        }
      }

      // Update confetti instances
      for (let i = 0; i < MAX_CONFETTI; i++) {
        const p = confettiParticles[i];
        if (!p.active) {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          confettiMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        p.life += dt;
        p.vy -= 2.4 * dt;
        p.vx *= Math.pow(0.45, dt);
        p.vz *= Math.pow(0.45, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        const fade = p.life > p.maxLife * 0.72 ? 1 - (p.life - p.maxLife * 0.72) / (p.maxLife * 0.28) : 1;
        _dummy.position.set(p.x, p.y, p.z);
        _euler.set(p.rx, p.ry, p.rz);
        _quat.setFromEuler(_euler);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.setScalar(Math.max(0, fade * p.scale));
        _dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, _dummy.matrix);

        if (p.life >= p.maxLife) {
          p.active = false;
        }
      }
      confettiMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs?.disconnect();
      window.removeEventListener('resize', handleResize);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);

      jarGeo.dispose();
      glassMat.dispose();
      rimMat.dispose();
      sheenGeo.dispose();
      sheenMat.dispose();
      coinGeo.dispose();
      coinEdgeMat.dispose();
      coinFaceMat.dispose();
      coinFaceTex.dispose();
      billMat.dispose();
      billTex.dispose();
      billMeshes.forEach((b) => b.mesh.geometry.dispose());
      fallingBillGeo.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      shadowTex.dispose();
      confettiGeo.dispose();
      confettiMat.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, [currency]);

  return (
    <div className={`mj3d-stage ${className}`}>
      <div ref={mountRef} className="mj3d-canvas-mount" aria-label="Interactive 3D savings jar" />
    </div>
  );
}
