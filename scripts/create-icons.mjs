import sharp from 'sharp';
for (const [file, size, coverage] of [
  ['icon-192.png', 192, 0.81],
  ['icon-512.png', 512, 0.81],
  ['icon-maskable.png', 512, 0.67],
  ['apple-touch-icon.png', 180, 0.81],
]) {
  const side = Math.round(size * coverage);
  const mark = await sharp('sources/arena-icon.webp').resize(side).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: '#0c0c10' } })
    .composite([{ input: mark, gravity: 'center' }])
    .png()
    .toFile('public/assets/icons/' + file);
}
