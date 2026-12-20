export function sample(image) {
  const canvas = new OffscreenCanvas(224, 224);
  const ctx = canvas.getContext("2d", {
    alpha: false,
    willReadFrequently: true,
  });
  ctx.drawImage(image, 0, 0, 224, 224);
  const views = [ctx.getImageData(0, 0, 224, 224)];

  // Reuse the same decoded source. The second view keeps the proportions of
  // central details that the full frame can shrink or stretch into a square.
  const width = image.naturalWidth ?? image.width;
  const height = image.naturalHeight ?? image.height;
  const side = Math.round(Math.min(width, height) / 2);
  if (side >= 32) {
    ctx.clearRect(0, 0, 224, 224);
    ctx.drawImage(
      image,
      (width - side) / 2,
      (height - side) / 2,
      side,
      side,
      0,
      0,
      224,
      224,
    );
    views.push(ctx.getImageData(0, 0, 224, 224));
  }
  return views;
}
