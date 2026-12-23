// Planche de captures côte à côte : node planche.cjs <sortie.jpg> <hauteur> <image>...
const sharp = require(process.env.SHARP || "sharp");
(async () => {
  const [out, h, ...imgs] = process.argv.slice(2);
  const H = Number(h);
  const bufs = await Promise.all(imgs.map((f) => sharp(f).resize({ height: H }).toBuffer({ resolveWithObject: true })));
  const W = bufs.reduce((s, b) => s + b.info.width + 16, 16);
  let x = 16;
  const comp = bufs.map((b) => { const c = { input: b.data, left: x, top: 16 }; x += b.info.width + 16; return c; });
  await sharp({ create: { width: W, height: H + 32, channels: 3, background: "#9a9aa2" } }).composite(comp).jpeg({ quality: 85 }).toFile(out);
})();
