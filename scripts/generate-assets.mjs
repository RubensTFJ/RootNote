import sharp from 'sharp';

const source = 'rootnote.png';
const jobs = [
  ['assets/images/rootnote-icon.png', 1024],
  ['assets/images/rootnote-logo.png', 128],
];

await Promise.all(jobs.map(([destination, size]) =>
  sharp(source).resize(size, size).png({ compressionLevel: 9 }).toFile(destination),
));

const { data: foregroundRgb, info } = await sharp(source)
  .resize(1024, 1024)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const foregroundRgba = Buffer.alloc(info.width * info.height * 4);
const faviconRgba = Buffer.alloc(info.width * info.height * 4);

for (let pixel = 0; pixel < info.width * info.height; pixel += 1) {
  const sourceOffset = pixel * 3;
  const destinationOffset = pixel * 4;
  foregroundRgba[destinationOffset] = foregroundRgb[sourceOffset];
  foregroundRgba[destinationOffset + 1] = foregroundRgb[sourceOffset + 1];
  foregroundRgba[destinationOffset + 2] = foregroundRgb[sourceOffset + 2];
  foregroundRgba[destinationOffset + 3] = Math.max(0, Math.min(255, (foregroundRgb[sourceOffset + 1] - 40) * 3));

  faviconRgba[destinationOffset] = 0;
  faviconRgba[destinationOffset + 1] = 120;
  faviconRgba[destinationOffset + 2] = 212;
  faviconRgba[destinationOffset + 3] = Math.max(0, Math.min(
    255,
    (foregroundRgb[sourceOffset + 1] - 65) * 3,
    (foregroundRgb[sourceOffset + 2] - 110) * 3,
  ));
}

const foreground = await sharp(foregroundRgba, {
  raw: { width: info.width, height: info.height, channels: 4 },
}).png({ compressionLevel: 9 }).toBuffer();
const adaptiveForeground = await sharp(foreground)
  .resize(738, 738)
  .extend({ top: 143, bottom: 143, left: 143, right: 143, background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9 })
  .toBuffer();
const faviconMark = await sharp(faviconRgba, {
  raw: { width: info.width, height: info.height, channels: 4 },
}).png({ compressionLevel: 9 }).toBuffer();
const { data: faviconAlpha, info: faviconInfo } = await sharp(faviconMark)
  .trim()
  .resize(56, 56, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .extractChannel('alpha')
  .raw()
  .toBuffer({ resolveWithObject: true });
const faviconSize = 64;
const faviconPadding = 4;
const faviconRgbaFinal = Buffer.alloc(faviconSize * faviconSize * 4);

for (let pixel = 0; pixel < faviconSize * faviconSize; pixel += 1) {
  const offset = pixel * 4;
  faviconRgbaFinal[offset] = 0;
  faviconRgbaFinal[offset + 1] = 120;
  faviconRgbaFinal[offset + 2] = 212;
}

for (let y = 0; y < faviconInfo.height; y += 1) {
  for (let x = 0; x < faviconInfo.width; x += 1) {
    const destinationOffset = ((y + faviconPadding) * faviconSize + x + faviconPadding) * 4;
    faviconRgbaFinal[destinationOffset + 3] = faviconAlpha[y * faviconInfo.width + x];
  }
}

const favicon = await sharp(faviconRgbaFinal, {
  raw: { width: faviconSize, height: faviconSize, channels: 4 },
}).png({ compressionLevel: 9 }).toBuffer();

await Promise.all([
  sharp(adaptiveForeground).toFile('assets/images/rootnote-foreground.png'),
  sharp(foreground).resize(256, 256).toFile('assets/images/rootnote-splash.png'),
  sharp(favicon).toFile('assets/images/rootnote-favicon.png'),
]);

console.log(`Generated ${jobs.length + 3} RootNote assets from ${source}.`);
