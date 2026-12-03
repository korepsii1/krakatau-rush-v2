// The minimap: a small live map of the whole circuit in a corner of the screen.
// The chase camera shows the cars big but only a slice of the track, so this keeps
// the "track recognisable from one screenshot" promise: the circuit's shape, the
// start line, and every car as a dot, all in one glance.

/** Draw the minimap for `geometry` with `cars` on it, inside the given box. */
export function drawMinimap(ctx, geometry, cars, x, y, width, height) {
  const { samples } = geometry;
  // The circuit's bounds, so the whole loop fits the box with a margin.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const sample of samples) {
    if (sample.x < minX) minX = sample.x;
    if (sample.y < minY) minY = sample.y;
    if (sample.x > maxX) maxX = sample.x;
    if (sample.y > maxY) maxY = sample.y;
  }
  const pad = 8;
  const scale = Math.min((width - pad * 2) / (maxX - minX), (height - pad * 2) / (maxY - minY));
  const offsetX = x + pad + ((width - pad * 2) - (maxX - minX) * scale) / 2 - minX * scale;
  const offsetY = y + pad + ((height - pad * 2) - (maxY - minY) * scale) / 2 - minY * scale;
  const toMapX = (worldX) => offsetX + worldX * scale;
  const toMapY = (worldY) => offsetY + worldY * scale;

  // Panel.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // The circuit as a pale loop.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(toMapX(samples[0].x), toMapY(samples[0].y));
  for (let i = 1; i < samples.length; i += 1) ctx.lineTo(toMapX(samples[i].x), toMapY(samples[i].y));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#33373d';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // The start line as a white tick across the loop.
  const start = samples[0];
  const angle = Math.atan2(start.tangentY, start.tangentX);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toMapX(start.x - Math.sin(angle) * 10), toMapY(start.y + Math.cos(angle) * 10));
  ctx.lineTo(toMapX(start.x + Math.sin(angle) * 10), toMapY(start.y - Math.cos(angle) * 10));
  ctx.stroke();

  // The cars: the player gets a gold ring, the rivals plain dots.
  for (let i = cars.length - 1; i >= 0; i -= 1) {
    const car = cars[i];
    const mapX = toMapX(car.x);
    const mapY = toMapY(car.y);
    if (i === 0) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mapX, mapY, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(mapX, mapY, i === 0 ? 4 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
