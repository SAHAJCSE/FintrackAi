import React, { useEffect, useRef } from 'react';

/**
 * EmeraldAuroraBg — React Bits–inspired ambient flowing emerald aurora canvas.
 * Renders silky, slowly drifting radial curtains over obsidian (dark) or soft mint (light).
 */
export function EmeraldAuroraBg({ mode = 'dark', intensity = 1, boostBottom = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const parent = canvas.parentElement;
      w = parent ? parent.clientWidth : window.innerWidth;
      h = parent ? parent.clientHeight : window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const start = performance.now();
    const draw = (now) => {
      const t = (now - start) * 0.00045;
      ctx.clearRect(0, 0, w, h);

      // Base fill
      if (mode === 'dark') {
        const base = ctx.createLinearGradient(0, 0, 0, h);
        base.addColorStop(0, '#040906');
        base.addColorStop(0.55, '#050c08');
        base.addColorStop(1, boostBottom ? '#051f12' : '#030805');
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
      } else {
        const base = ctx.createLinearGradient(0, 0, 0, h);
        base.addColorStop(0, '#f3fcf6');
        base.addColorStop(0.55, '#e8f9ee');
        base.addColorStop(1, boostBottom ? '#cef5da' : '#eefaf2');
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
      }

      // Drifting aurora blobs
      const blobs = [
        {
          x: w * (0.28 + Math.sin(t * 0.9) * 0.16),
          y: h * (0.22 + Math.cos(t * 0.7) * 0.08),
          r: Math.max(w, h) * 0.44,
          color: mode === 'dark' ? `rgba(16, 185, 129, ${0.14 * intensity})` : `rgba(34, 197, 94, ${0.16 * intensity})`,
        },
        {
          x: w * (0.76 + Math.cos(t * 0.8) * 0.15),
          y: h * (0.34 + Math.sin(t * 0.6) * 0.1),
          r: Math.max(w, h) * 0.4,
          color: mode === 'dark' ? `rgba(0, 255, 136, ${0.09 * intensity})` : `rgba(16, 185, 129, ${0.14 * intensity})`,
        },
        {
          x: w * (0.5 + Math.sin(t * 0.55) * 0.14),
          y: boostBottom ? h * 0.9 : h * (0.78 + Math.cos(t * 0.65) * 0.07),
          r: Math.max(w, h) * (boostBottom ? 0.55 : 0.42),
          color:
            mode === 'dark'
              ? `rgba(22, 196, 127, ${(boostBottom ? 0.42 : 0.16) * intensity})`
              : `rgba(52, 211, 153, ${(boostBottom ? 0.36 : 0.18) * intensity})`,
        },
      ];

      ctx.globalCompositeOperation = mode === 'dark' ? 'screen' : 'multiply';
      if (mode === 'light') ctx.globalCompositeOperation = 'source-over';
      for (const b of blobs) {
        const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        grad.addColorStop(0, b.color);
        grad.addColorStop(0.55, mode === 'dark' ? 'rgba(6, 78, 59, 0.04)' : 'rgba(209, 250, 229, 0.04)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      if (boostBottom && mode === 'dark') {
        const bottomGlow = ctx.createRadialGradient(w * 0.5, h * 0.93, 12, w * 0.5, h * 0.9, w * 0.85);
        bottomGlow.addColorStop(0, `rgba(46, 255, 138, ${0.52 * intensity})`);
        bottomGlow.addColorStop(0.32, `rgba(16, 185, 129, ${0.28 * intensity})`);
        bottomGlow.addColorStop(0.68, `rgba(4, 78, 45, ${0.1 * intensity})`);
        bottomGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bottomGlow;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.globalCompositeOperation = 'source-over';
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode, intensity, boostBottom]);

  return <canvas ref={canvasRef} className="ac-aurora-canvas" aria-hidden="true" />;
}

/**
 * EnergyOrb — React Bits–inspired organic swirling neon emerald energy sphere.
 * Layered deformed wave ribbons + additive specular highlights replicate the glowing
 * fluid green orb from the reference screenshot at 60fps.
 */
export function EnergyOrb({ size = 216, state = 'idle', mode = 'dark' }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pad = Math.round(size * 0.42);
    const total = size + pad;
    canvas.width = Math.floor(total * dpr);
    canvas.height = Math.floor(total * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = total / 2;
    const cy = total / 2;
    const baseR = size * 0.37;
    const layers = 16;
    const steps = 96;

    let rafId = 0;
    const start = performance.now();

    const draw = (now) => {
      const curState = stateRef.current;
      const speedMult = curState === 'thinking' ? 2.1 : curState === 'speaking' ? 1.65 : 1;
      const warpMult = curState === 'thinking' ? 1.45 : curState === 'speaking' ? 1.35 : 1;
      const t = (now - start) * 0.0012 * speedMult;

      ctx.clearRect(0, 0, total, total);

      const px = pointerRef.current.x * 6;
      const py = pointerRef.current.y * 6;
      const ox = cx + px;
      const oy = cy + py;

      // Ambient outer emerald halo
      const halo = ctx.createRadialGradient(ox, oy, baseR * 0.25, ox, oy, baseR * 1.55);
      if (mode === 'dark') {
        halo.addColorStop(0, 'rgba(16, 255, 136, 0.22)');
        halo.addColorStop(0.55, 'rgba(16, 185, 129, 0.14)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        halo.addColorStop(0, 'rgba(34, 197, 94, 0.28)');
        halo.addColorStop(0.6, 'rgba(16, 185, 129, 0.14)');
        halo.addColorStop(1, 'rgba(16, 185, 129, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(ox, oy, baseR * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Deep inner orb body
      const body = ctx.createRadialGradient(ox - baseR * 0.2, oy - baseR * 0.22, baseR * 0.08, ox, oy, baseR * 1.04);
      if (mode === 'dark') {
        body.addColorStop(0, '#042715');
        body.addColorStop(0.62, '#02170c');
        body.addColorStop(1, 'rgba(16, 224, 128, 0.26)');
      } else {
        body.addColorStop(0, '#0f3d26');
        body.addColorStop(0.65, '#072a19');
        body.addColorStop(1, 'rgba(34, 197, 94, 0.45)');
      }
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(ox, oy, baseR * 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Overlapping neon energy wave shells (creates the swirling fluid caustics!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const breathing = 1 + Math.sin(t * 1.7) * (curState === 'speaking' ? 0.055 : 0.025);

      for (let l = 0; l < layers; l++) {
        const phase = (l / layers) * Math.PI * 2;
        const rLayer = baseR * breathing * (0.76 + (l / layers) * 0.29);

        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const wave1 = Math.sin(theta * 3 + t * 1.45 + phase) * (baseR * 0.085 * warpMult);
          const wave2 = Math.cos(theta * 5 - t * 1.1 + phase * 1.4) * (baseR * 0.052 * warpMult);
          const wave3 = Math.sin(theta * 2 + t * 0.8 - phase * 0.9) * (baseR * 0.048);
          const r = rLayer + wave1 + wave2 + wave3;
          const x = ox + Math.cos(theta) * r;
          const y = oy + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();

        const alpha = 0.09 + Math.sin(phase + t) * 0.05;
        const hueLight = l % 3 === 0 ? 'rgba(110, 255, 185,' : l % 2 === 0 ? 'rgba(22, 232, 128,' : 'rgba(16, 185, 129,';
        ctx.strokeStyle = `${hueLight} ${Math.max(0.05, alpha)})`;
        ctx.lineWidth = l % 4 === 0 ? 2.4 : 1.3;
        ctx.stroke();
      }

      // Bright swirling rim folds (the crisp glowing neon edges visible in Screenshot 2)
      for (let k = 0; k < 4; k++) {
        const kPhase = k * (Math.PI / 2);
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const pinch = Math.sin(theta * 3 + t * 1.2 + kPhase) * (baseR * 0.11 * warpMult);
          const ridge = Math.cos(theta * 4 - t * 1.5 + kPhase * 0.7) * (baseR * 0.055 * warpMult);
          const r = baseR * breathing * 0.97 + pinch + ridge;
          const x = ox + Math.cos(theta) * r;
          const y = oy + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = k === 0 ? 'rgba(182, 255, 214, 0.45)' : 'rgba(34, 240, 134, 0.25)';
        ctx.lineWidth = k === 0 ? 2.0 : 1.2;
        ctx.stroke();
      }

      // Internal diagonal satin light ribbons
      for (let s = 0; s < 5; s++) {
        const ang = s * 0.6 + t * 0.45;
        ctx.beginPath();
        for (let j = -14; j <= 14; j++) {
          const u = j / 14;
          const localX = u * baseR * 0.88;
          const env = Math.cos(u * Math.PI * 0.5);
          const localY = Math.sin(u * 4.2 + t * 1.9 + s * 1.1) * baseR * 0.26 * env * warpMult;
          const rx = localX * Math.cos(ang) - localY * Math.sin(ang);
          const ry = localX * Math.sin(ang) + localY * Math.cos(ang);
          if (j === -14) ctx.moveTo(ox + rx, oy + ry);
          else ctx.lineTo(ox + rx, oy + ry);
        }
        ctx.strokeStyle = 'rgba(90, 255, 175, 0.2)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    const handleMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      pointerRef.current = {
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      };
    };
    const handleLeave = () => {
      pointerRef.current = { x: 0, y: 0 };
    };
    canvas.addEventListener('pointermove', handleMove);
    canvas.addEventListener('pointerleave', handleLeave);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', handleMove);
      canvas.removeEventListener('pointerleave', handleLeave);
    };
  }, [size, mode]);

  const total = size + Math.round(size * 0.42);
  return (
    <canvas
      ref={canvasRef}
      className="ac-orb-canvas"
      style={{ width: `${total}px`, height: `${total}px` }}
      aria-hidden="true"
    />
  );
}

/**
 * VoiceWaveRibbon — Flowing neon emerald dotted mesh sine-wave visualizer.
 * Matches the live voice wave screenshot and responds to real mic amplitude in real time.
 */
export function VoiceWaveRibbon({ amplitude = 0.25, active = true, mode = 'dark' }) {
  const canvasRef = useRef(null);
  const ampRef = useRef(amplitude);
  const activeRef = useRef(active);
  ampRef.current = amplitude;
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let w = 0;
    let h = 0;
    let smoothAmp = 0.22;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const parent = canvas.parentElement;
      w = parent ? parent.clientWidth : window.innerWidth;
      h = 200;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const strands = 14;
    const points = 78;
    const start = performance.now();

    const draw = (now) => {
      const t = (now - start) * 0.0022;
      const targetAmp = activeRef.current ? Math.max(0.2, Math.min(1, ampRef.current)) : 0.08;
      smoothAmp += (targetAmp - smoothAmp) * 0.14;

      ctx.clearRect(0, 0, w, h);
      const midY = h / 2;

      ctx.save();
      ctx.globalCompositeOperation = mode === 'dark' ? 'lighter' : 'source-over';

      for (let s = 0; s < strands; s++) {
        const norm = s / (strands - 1); // 0..1
        const offset = (norm - 0.5) * 1.15;
        const strandFreq = 2.6 + norm * 1.15;
        const strandSpeed = 1.0 + norm * 0.45;
        const alphaBase = mode === 'dark' ? 0.12 + (1 - Math.abs(offset)) * 0.24 : 0.24 + (1 - Math.abs(offset)) * 0.35;

        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
        grad.addColorStop(0.16, `rgba(22, 232, 130, ${alphaBase})`);
        grad.addColorStop(0.5, `rgba(145, 255, 200, ${Math.min(0.85, alphaBase * 1.5)})`);
        grad.addColorStop(0.84, `rgba(16, 200, 120, ${alphaBase})`);
        grad.addColorStop(1, 'rgba(16, 185, 129, 0)');

        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const u = i / points;
          const x = u * w;
          const envelope = Math.sin(u * Math.PI); // Smooth fade to 0 at edges
          const primary = Math.sin(u * Math.PI * strandFreq - t * strandSpeed + s * 0.42);
          const secondary = Math.cos(u * Math.PI * 1.9 + t * 0.9 - s * 0.28) * 0.48;
          const y = midY + (primary + secondary) * (42 * smoothAmp + 10) * envelope + offset * 14 * envelope;

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = s % 4 === 0 ? 1.8 : 1.0;
        ctx.stroke();

        // Fine luminous mesh particles along alternate strands
        if (s % 2 === 0) {
          ctx.fillStyle = mode === 'dark' ? 'rgba(168, 255, 212, 0.34)' : 'rgba(16, 185, 129, 0.45)';
          for (let i = 3; i < points - 2; i += 2) {
            const u = i / points;
            const envelope = Math.sin(u * Math.PI);
            if (envelope < 0.22) continue;
            const x = u * w;
            const primary = Math.sin(u * Math.PI * strandFreq - t * strandSpeed + s * 0.42);
            const secondary = Math.cos(u * Math.PI * 1.9 + t * 0.9 - s * 0.28) * 0.48;
            const y = midY + (primary + secondary) * (42 * smoothAmp + 10) * envelope + offset * 14 * envelope;
            ctx.beginPath();
            ctx.arc(x, y, 0.9 + (envelope * 0.7), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode]);

  return <canvas ref={canvasRef} className="ac-wave-canvas" aria-hidden="true" />;
}
