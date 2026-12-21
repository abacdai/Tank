// Shared canvas art helpers for the Royal Crown, Elevated Throne Dais,
// smiling homing poop ("shit") bullet, and heavy poop-damage overlay.

export function drawRoyalCrown(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  timeSec = 0
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(timeSec * 3.5) * 1.1);
  ctx.scale(scale, scale);

  // Warm golden aura
  ctx.shadowColor = 'rgba(250, 204, 21, 0.7)';
  ctx.shadowBlur = 8;

  // Crown silhouette
  ctx.beginPath();
  ctx.moveTo(-11, 5);
  ctx.lineTo(-13, -6);
  ctx.lineTo(-5.5, -1);
  ctx.lineTo(0, -10);
  ctx.lineTo(5.5, -1);
  ctx.lineTo(13, -6);
  ctx.lineTo(11, 5);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, -10, 0, 5);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.5, '#FACC15');
  grad.addColorStop(1, '#CA8A04');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Base rim band
  ctx.fillStyle = '#B45309';
  ctx.fillRect(-10.5, 2.2, 21, 2.8);

  // Royal jewels on the tips
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(0, -2.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(-6, 0.2, 1.4, 0, Math.PI * 2);
  ctx.arc(6, 0.2, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Pearls on points
  ctx.fillStyle = '#FEF9C3';
  ctx.beginPath();
  ctx.arc(-13, -6.6, 1.5, 0, Math.PI * 2);
  ctx.arc(0, -10.8, 1.8, 0, Math.PI * 2);
  ctx.arc(13, -6.6, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawSmilingPoop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  timeSec = 0,
  showStink = true
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Wobbly animated stink lines
  if (showStink) {
    ctx.strokeStyle = 'rgba(132, 108, 42, 0.72)';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i += 1) {
      const sx = i * 6.5;
      const wave = Math.sin(timeSec * 8 + i * 1.9) * 2;
      ctx.beginPath();
      ctx.moveTo(sx, -15);
      ctx.quadraticCurveTo(sx + wave, -20, sx - wave * 0.5, -25);
      ctx.stroke();
    }
  }

  // Soft ground shadow
  ctx.fillStyle = 'rgba(42, 24, 12, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 10.5, 11.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bottom tier swirl
  ctx.fillStyle = '#6B3E26';
  ctx.strokeStyle = '#3B1E10';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 6.2, 12.2, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Middle tier swirl
  ctx.fillStyle = '#7C4A2D';
  ctx.beginPath();
  ctx.ellipse(0, 0.8, 9.6, 4.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Top peak swirl
  ctx.fillStyle = '#8B5434';
  ctx.beginPath();
  ctx.moveTo(-6.2, -1.2);
  ctx.quadraticCurveTo(-5, -9, 1.5, -13.5);
  ctx.quadraticCurveTo(0.8, -8, 6, -5.2);
  ctx.quadraticCurveTo(7.4, -2.5, 5.8, -0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glossy brown highlight
  ctx.fillStyle = 'rgba(255, 228, 196, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-4.5, 4.2, 3.6, 1.3, -0.25, 0, Math.PI * 2);
  ctx.ellipse(-3.2, -1.4, 2.4, 1.1, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Big goofy cartoon eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#2B160B';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(-3.6, 3.0, 2.7, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(3.6, 3.0, 2.7, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pupils
  ctx.fillStyle = '#1C1008';
  ctx.beginPath();
  ctx.arc(-3.2, 3.4, 1.35, 0, Math.PI * 2);
  ctx.arc(4.0, 3.4, 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Eye glints
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-3.7, 2.6, 0.55, 0, Math.PI * 2);
  ctx.arc(3.5, 2.6, 0.55, 0, Math.PI * 2);
  ctx.fill();

  // Wide mischievous smile
  ctx.strokeStyle = '#2B160B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 5.2, 4.2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

export function drawPoopDamageOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec = 0
): void {
  ctx.save();
  ctx.translate(x, y);

  // Dark scorch / splatter ring under damaged tank
  ctx.fillStyle = 'rgba(72, 42, 20, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-5, 6, 10, 6, 0.3, 0, Math.PI * 2);
  ctx.ellipse(9, -3, 8, 5, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Jagged crack marks
  ctx.strokeStyle = '#1F2937';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-11, -5);
  ctx.lineTo(-4, -1);
  ctx.lineTo(-7, 5);
  ctx.moveTo(4, -7);
  ctx.lineTo(10, -1);
  ctx.lineTo(6, 7);
  ctx.stroke();

  // Splattered poop blobs
  ctx.fillStyle = '#6B3E26';
  ctx.beginPath();
  ctx.arc(-10, -6, 4.2, 0, Math.PI * 2);
  ctx.arc(8, 7, 4.8, 0, Math.PI * 2);
  ctx.arc(10, -9, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Rising damage smoke puffs
  const p1 = (timeSec * 1.4) % 1;
  const p2 = (timeSec * 1.4 + 0.5) % 1;
  ctx.fillStyle = `rgba(68, 64, 60, ${0.55 * (1 - p1)})`;
  ctx.beginPath();
  ctx.arc(-4 + Math.sin(timeSec * 3) * 3, -8 - p1 * 18, 4 + p1 * 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(107, 62, 38, ${0.42 * (1 - p2)})`;
  ctx.beginPath();
  ctx.arc(5 - Math.cos(timeSec * 2.5) * 3, -6 - p2 * 16, 3.5 + p2 * 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Mini smiling poop plopped right on top of the damaged hull
  drawSmilingPoop(ctx, 0, -4, 0.78, timeSec, true);

  ctx.restore();
}

export function drawCutBarrelStub(ctx: CanvasRenderingContext2D): void {
  // Chopped-off jagged barrel stub indicating the losing tank cannot fire
  ctx.fillStyle = '#374151';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.6;
  ctx.fillRect(2, -3.5, 7, 7);
  ctx.strokeRect(2, -3.5, 7, 7);
  // Broken edge red/orange rim
  ctx.strokeStyle = '#991B1B';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(9, -3.5);
  ctx.lineTo(10.5, -1);
  ctx.lineTo(8.5, 1.2);
  ctx.lineTo(10, 3.5);
  ctx.stroke();
}

export function drawThroneDais(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();

  // Deep elevated drop shadow so the throne platform reads clearly higher than the floor
  ctx.fillStyle = 'rgba(28, 18, 10, 0.38)';
  ctx.beginPath();
  ctx.roundRect(x + 9, y + 13, w + 4, h + 4, 12);
  ctx.fill();

  // Outer stone/marble step skirt (elevation wall)
  const skirtGrad = ctx.createLinearGradient(x, y, x, y + h + 10);
  skirtGrad.addColorStop(0, '#92400E');
  skirtGrad.addColorStop(0.65, '#B45309');
  skirtGrad.addColorStop(1, '#451A03');
  ctx.fillStyle = skirtGrad;
  ctx.beginPath();
  ctx.roundRect(x, y + 3, w, h + 3, 10);
  ctx.fill();

  // Upper gilded marble platform top
  const topGrad = ctx.createLinearGradient(x, y, x, y + h);
  topGrad.addColorStop(0, '#FEF08A');
  topGrad.addColorStop(0.18, '#F59E0B');
  topGrad.addColorStop(0.85, '#D97706');
  topGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = topGrad;
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h - 2, 10);
  ctx.fill();
  ctx.stroke();

  // Recessed royal crimson velvet dais pad
  ctx.fillStyle = '#991B1B';
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 11, y + 10, w - 22, h - 22, 7);
  ctx.fill();
  ctx.stroke();

  // Golden corner pillar finials
  const corners = [
    [x + 6, y + 6],
    [x + w - 6, y + 6],
    [x + 6, y + h - 8],
    [x + w - 6, y + h - 8],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Ornate throne backrest crest behind center
  const midX = x + w / 2;
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(midX - 24, y + 12, 48, 12, 5);
  ctx.fill();
  ctx.stroke();

  // Stepped red carpet stair indicator on bottom face
  ctx.fillStyle = '#7F1D1D';
  ctx.fillRect(midX - 18, y + h - 10, 36, 15);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(midX - 18, y + h - 10, 36, 15);
  ctx.beginPath();
  ctx.moveTo(midX - 18, y + h - 3);
  ctx.lineTo(midX + 18, y + h - 3);
  ctx.stroke();

  ctx.restore();
}
