import sharp from 'sharp';

const jobs = [
  ['assets/rootnote-mark.svg', 'assets/images/rootnote-icon.png', 1024],
  ['assets/rootnote-foreground.svg', 'assets/images/rootnote-foreground.png', 1024],
  ['assets/rootnote-mark.svg', 'assets/images/rootnote-splash.png', 256],
  ['assets/rootnote-mark.svg', 'assets/images/rootnote-favicon.png', 64],
];

await Promise.all(jobs.map(([source, destination, size]) =>
  sharp(source).resize(size, size).png({ compressionLevel: 9 }).toFile(destination),
));

console.log(`Generated ${jobs.length} RootNote assets.`);
