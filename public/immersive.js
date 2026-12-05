(() => {
  const stage = document.getElementById('immersive-stage');
  const canvas = document.getElementById('pollen-canvas');
  if (!stage || !canvas) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const layers = [...stage.querySelectorAll('[data-depth]')];
  let targetX = 0, targetY = 0, currentX = 0, currentY = 0;
  let raf = 0;

  stage.addEventListener('pointermove', (event) => {
    if (!finePointer.matches || reduced.matches) return;
    const rect = stage.getBoundingClientRect();
    targetX = (event.clientX - rect.left) / rect.width - 0.5;
    targetY = (event.clientY - rect.top) / rect.height - 0.5;
  }, { passive: true });

  stage.addEventListener('pointerleave', () => {
    targetX = 0;
    targetY = 0;
  }, { passive: true });

  function paintLayers() {
    currentX += (targetX - currentX) * 0.055;
    currentY += (targetY - currentY) * 0.055;
    for (const layer of layers) {
      const depth = Number(layer.dataset.depth) || 0;
      layer.style.translate = `${(-currentX * depth * 34).toFixed(2)}px ${(-currentY * depth * 26).toFixed(2)}px`;
    }
    if (Math.abs(targetX - currentX) > 0.0005 || Math.abs(targetY - currentY) > 0.0005) {
      raf = requestAnimationFrame(paintLayers);
    } else {
      raf = 0;
    }
  }

  stage.addEventListener('pointermove', () => {
    if (!raf && finePointer.matches && !reduced.matches) raf = requestAnimationFrame(paintLayers);
  }, { passive: true });

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let width = 0, height = 0, dpr = 1, particles = [], animation = 0;

  function resize() {
    const rect = stage.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = width < 700 ? 26 : 58;
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.45 + Math.random() * 1.55,
      speed: 0.08 + Math.random() * 0.24,
      drift: (Math.random() - 0.5) * 0.16,
      alpha: 0.12 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
    }));
    draw(0);
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      if (!reduced.matches) {
        p.y -= p.speed;
        p.x += p.drift + Math.sin(time * 0.00025 + p.phase) * 0.035;
        if (p.y < -8) { p.y = height + 8; p.x = Math.random() * width; }
        if (p.x < -8) p.x = width + 8;
        if (p.x > width + 8) p.x = -8;
      }
      const flicker = reduced.matches ? 1 : 0.72 + Math.sin(time * 0.0008 + p.phase) * 0.28;
      ctx.beginPath();
      ctx.fillStyle = `rgba(246,241,223,${p.alpha * flicker})`;
      ctx.shadowColor = 'rgba(246,241,223,.45)';
      ctx.shadowBlur = p.r * 5;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    if (!reduced.matches && !document.hidden && stage.offsetParent !== null) animation = requestAnimationFrame(draw);
  }

  function start() {
    cancelAnimationFrame(animation);
    if (!reduced.matches && !document.hidden && stage.offsetParent !== null) animation = requestAnimationFrame(draw);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  document.addEventListener('visibilitychange', start);
  reduced.addEventListener?.('change', start);
  resize();
  start();
})();
