interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmplitude: number;
  driftSpeed: number;
  driftPhase: number;
  windX: number;
  opacity: number;
  rotation: number;
  rotationSpeed: number;
  kind: 'crystal' | 'flurry';
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function createFlake(width: number, height: number, spawnAboveViewport: boolean): Snowflake {
  const isCrystal = Math.random() < 0.36;
  const radius = isCrystal ? randomBetween(4.5, 8.5) : randomBetween(1.6, 3.8);
  const depthFactor = isCrystal ? randomBetween(0.8, 1.25) : randomBetween(0.55, 0.95);

  return {
    x: randomBetween(0, width),
    y: spawnAboveViewport ? randomBetween(-height * 0.15, -radius * 2) : randomBetween(0, height),
    radius,
    speedY: randomBetween(24, 52) * depthFactor,
    driftAmplitude: randomBetween(12, 34) * depthFactor,
    driftSpeed: randomBetween(0.45, 1.05),
    driftPhase: randomBetween(0, Math.PI * 2),
    windX: randomBetween(-5, 9),
    opacity: isCrystal ? randomBetween(0.65, 0.92) : randomBetween(0.45, 0.8),
    rotation: randomBetween(0, Math.PI * 2),
    rotationSpeed: randomBetween(-0.65, 0.65),
    kind: isCrystal ? 'crystal' : 'flurry',
  };
}

function drawCrystalPath(ctx: CanvasRenderingContext2D, radius: number): void {
  const branchStart = radius * 0.52;
  const branchLength = radius * 0.34;
  const branchAngle = Math.PI / 5;

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Primary crystal arm
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * radius, sin * radius);

    // Symmetrical side branches
    const bx = cos * branchStart;
    const by = sin * branchStart;

    ctx.moveTo(bx, by);
    ctx.lineTo(
      bx + Math.cos(angle - branchAngle) * branchLength,
      by + Math.sin(angle - branchAngle) * branchLength
    );

    ctx.moveTo(bx, by);
    ctx.lineTo(
      bx + Math.cos(angle + branchAngle) * branchLength,
      by + Math.sin(angle + branchAngle) * branchLength
    );
  }
}

function drawFlake(ctx: CanvasRenderingContext2D, flake: Snowflake, drawX: number): void {
  ctx.save();
  ctx.translate(drawX, flake.y);

  if (flake.kind === 'crystal') {
    ctx.rotate(flake.rotation);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    drawCrystalPath(ctx, flake.radius);

    // Soft icy halo keeps snowflakes visible over both dark hero and white sections
    ctx.strokeStyle = `rgba(100, 155, 198, ${(flake.opacity * 0.42).toFixed(3)})`;
    ctx.lineWidth = Math.max(2.2, flake.radius * 0.36);
    ctx.stroke();

    // Crisp snow-white core
    ctx.strokeStyle = `rgba(255, 255, 255, ${flake.opacity.toFixed(3)})`;
    ctx.lineWidth = Math.max(1.15, flake.radius * 0.18);
    ctx.stroke();
  } else {
    // Soft icy outer ring
    ctx.beginPath();
    ctx.arc(0, 0, flake.radius + 0.9, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(100, 155, 198, ${(flake.opacity * 0.32).toFixed(3)})`;
    ctx.fill();

    // Crisp snow dot
    ctx.beginPath();
    ctx.arc(0, 0, flake.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${flake.opacity.toFixed(3)})`;
    ctx.fill();
  }

  ctx.restore();
}

export function mount(): () => void {
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let stopCanvas: (() => void) | null = null;

  const startCanvas = (): (() => void) => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.dataset.temporaryFeature = 'snowflakes';
    canvas.className = 'fixed inset-0 z-40 pointer-events-none';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return () => {};
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let flakes: Snowflake[] = [];
    let animationFrameId = 0;
    let lastTimestamp = 0;
    let elapsed = 0;
    let isRunning = !document.hidden;

    const getTargetFlakeCount = (viewportWidth: number) =>
      Math.min(68, Math.max(24, Math.floor(viewportWidth / 22)));

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = getTargetFlakeCount(width);
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => createFlake(width, height, false));
      } else if (flakes.length < targetCount) {
        const additions = Array.from({ length: targetCount - flakes.length }, () =>
          createFlake(width, height, false)
        );
        flakes = [...flakes, ...additions];
      } else if (flakes.length > targetCount) {
        flakes = flakes.slice(0, targetCount);
      }
    };

    const renderFrame = (timestamp: number) => {
      if (!isRunning) {
        return;
      }

      if (lastTimestamp === 0) {
        lastTimestamp = timestamp;
      }

      const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
      lastTimestamp = timestamp;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      const margin = 24;
      for (let i = 0; i < flakes.length; i++) {
        const flake = flakes[i];
        flake.y += flake.speedY * dt;
        flake.x += flake.windX * dt;
        flake.rotation += flake.rotationSpeed * dt;

        const swayOffset =
          Math.sin(elapsed * flake.driftSpeed + flake.driftPhase) * flake.driftAmplitude;
        const drawX = flake.x + swayOffset;

        if (flake.y > height + margin) {
          flakes[i] = createFlake(width, height, true);
          continue;
        }

        if (flake.x > width + margin * 2) {
          flake.x = -margin;
        } else if (flake.x < -margin * 2) {
          flake.x = width + margin;
        }

        drawFlake(ctx, flake, drawX);
      }

      animationFrameId = window.requestAnimationFrame(renderFrame);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isRunning = false;
        window.cancelAnimationFrame(animationFrameId);
      } else {
        isRunning = true;
        lastTimestamp = 0;
        animationFrameId = window.requestAnimationFrame(renderFrame);
      }
    };

    resize();
    if (isRunning) {
      animationFrameId = window.requestAnimationFrame(renderFrame);
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isRunning = false;
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.remove();
    };
  };

  const syncMotionPreference = (reducedMotion: boolean) => {
    if (reducedMotion) {
      stopCanvas?.();
      stopCanvas = null;
    } else if (!stopCanvas) {
      stopCanvas = startCanvas();
    }
  };

  const handleMotionChange = (event: MediaQueryListEvent) => {
    syncMotionPreference(event.matches);
  };

  syncMotionPreference(mediaQuery.matches);
  mediaQuery.addEventListener('change', handleMotionChange);

  return () => {
    mediaQuery.removeEventListener('change', handleMotionChange);
    stopCanvas?.();
    stopCanvas = null;
  };
}
