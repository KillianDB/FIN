const fs = require('fs');
const src = fs.readFileSync('app.js', 'utf8');
const a = src.indexOf('const FUNKO_SKINS');
const b = src.indexOf('function parseFunkoConfig');
const code = src.slice(a, b);
const fn = new Function(code + '; return { buildFunkoSvg, funkoToDataUrl, defaultFunkoConfig, FUNKO_HAIRS, FUNKO_OUTFITS, FUNKO_ACCESSORIES, FUNKO_EYES, FUNKO_HAIR_COLORS, FUNKO_OUTFIT_COLORS };');
const F = fn();
const cells = [];
let i = 0;
const hairColors = F.FUNKO_HAIR_COLORS;
F.FUNKO_HAIRS.forEach((h, hi) => {
    const cfg = Object.assign(F.defaultFunkoConfig(), {
        skin: hi % 6, hair: h.id, hairColor: hairColors[hi % hairColors.length],
        eyes: F.FUNKO_EYES[hi % 4].id, outfit: F.FUNKO_OUTFITS[hi % 4].id,
        outfitColor: F.FUNKO_OUTFIT_COLORS[hi % 8], accessory: 'none'
    });
    cells.push(cfg);
});
F.FUNKO_ACCESSORIES.forEach((a, ai) => {
    cells.push(Object.assign(F.defaultFunkoConfig(), { hair: ai % 2 ? 'long' : 'short', accessory: a.id, skin: ai % 6, eyes: F.FUNKO_EYES[ai % 4].id, outfit: F.FUNKO_OUTFITS[(ai + 1) % 4].id, outfitColor: F.FUNKO_OUTFIT_COLORS[(ai + 2) % 8] }));
});
let html = '<html><body style="margin:0;background:#1a1d24;display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:1000px">';
cells.forEach(c => {
    const url = F.funkoToDataUrl(c);
    html += `<div style="width:150px;height:150px;border-radius:24px;background:#2a2f3a;display:flex;align-items:center;justify-content:center"><img src="${url}" width="140" height="140"></div>`;
});
// miniatura circular
html += '<div style="width:100%;display:flex;gap:10px">';
cells.slice(0, 6).forEach(c => {
    html += `<span style="width:56px;height:56px;border-radius:50%;background:#78d68c;padding:2px;overflow:hidden;display:inline-block"><img src="${F.funkoToDataUrl(c)}" style="width:100%;height:100%;border-radius:50%"></span>`;
});
html += '</div></body></html>';
fs.writeFileSync('_preview.html', html);
console.log('len url', F.funkoToDataUrl(cells[0]).length);

