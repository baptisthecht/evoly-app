const { chromium } = require(process.env.PW || "playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 320, height: 800 } });
  await p.goto(process.argv[2], { waitUntil: "networkidle" });
  const r = await p.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const out = [];
    for (const e of document.querySelectorAll("body *")) {
      if (e.closest(".frame, .at-prev, .tabs")) continue;
      const x = e.getBoundingClientRect();
      if (x.right > W + 1 && x.width > 0) out.push(`${e.tagName.toLowerCase()}.${[...e.classList].join(".")} ${Math.round(x.left)}→${Math.round(x.right)} « ${(e.innerText || "").trim().slice(0, 30)} »`);
    }
    return { W, sw: document.documentElement.scrollWidth, out: out.slice(0, 20) };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
