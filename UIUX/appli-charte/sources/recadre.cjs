// Recadre les captures d'aujourd'hui depuis le haut : node recadre.cjs <png> <jpg> <hauteur> (chemin de sharp dans SHARP)
const sharp = require(process.env.SHARP || "sharp");
const [src, out, h] = process.argv.slice(2);
(async () => {
  const m = await sharp(src).metadata();
  const height = Math.min(Number(h), m.height);
  await sharp(src).extract({ left: 0, top: 0, width: m.width, height }).jpeg({ quality: 62, mozjpeg: true }).toFile(out);
  console.log(out.split("/").pop(), m.width, height);
})();
