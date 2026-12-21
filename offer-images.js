// The main state only holds an opaque key. Store image bytes separately.
const { randomBytes } = require("node:crypto");
const schema = "CREATE TABLE IF NOT EXISTS fb_covers (offer_id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, image BYTEA NOT NULL)";
// Banner slots use negative keys, service IDs are always positive.
function updateAppearance(db, p, admin) {
  if (!admin) throw Error("Chỉ quản trị viên được chỉnh giao diện.");
  const settings = db.appearance ??= {};
  if (p.a === "siteTheme") {
    if (p.reset === true) {
      delete settings.theme;
      return;
    }
    const theme = {};
    for (const key of ["brand", "accent", "paper"]) {
      if (typeof p[key] !== "string" || !/^#[0-9a-f]{6}$/i.test(p[key]))
        throw Error("Mã màu không hợp lệ.");
      theme[key] = p[key];
    }
    settings.theme = theme;
    return;
  }
  if (!Number.isInteger(p.slot) || p.slot < 0 || p.slot > 2)
    throw Error("Vị trí ảnh không hợp lệ.");
  const banners = settings.banners ??= {};
  if (p.reset === true) {
    delete banners[p.slot];
    return;
  }
  if (typeof p.cover !== "string" || p.cover.length > 220000 ||
      !/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(p.cover))
    throw Error("Ảnh bìa không hợp lệ.");
  const image = { id: -1 - p.slot, cover: p.cover };
  const args = packImage(image);
  banners[p.slot] = image.cover;
  return args;
}
function takeCover(db, p) {
  if (!["offer", "editOffer", "cover"].includes(p.a) || !p.cover) return;
  const offer = p.a === "offer" ? db.offers.at(-1) : db.offers.find(o => o.id === +p.id);
  return packImage(offer);
}
function packImage(offer) {
  const bytes = Buffer.from(offer.cover.split(",")[1], "base64");
  if (bytes.length < 20 || bytes.toString("ascii", 0, 4) !== "RIFF" ||
      bytes.toString("ascii", 8, 12) !== "WEBP" || bytes.readUInt32LE(4) + 8 !== bytes.length)
    throw Error("Ảnh không hợp lệ. Hãy chọn ảnh khác.");
  const token = randomBytes(16).toString("hex");
  offer.cover = "/cover/" + token;
  return [offer.id, token, bytes];
}
async function saveCover(client, args) {
  await client.query(schema);
  await client.query(
    "INSERT INTO fb_covers VALUES($1,$2,$3) ON CONFLICT(offer_id) DO UPDATE SET token=excluded.token,image=excluded.image",
    args,
  );
}
function sendCover(res, row) {
  if (!row) {
    res.statusCode = 404;
    return res.end();
  }
  res.setHeader("Content-Type", "image/webp");
  res.setHeader("Cache-Control", "private, max-age=3600");
  res.end(Buffer.from(row.image));
}
module.exports = { updateAppearance, schema, takeCover, saveCover, sendCover };
