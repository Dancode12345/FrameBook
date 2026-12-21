// The main state only holds an opaque key. Store image bytes separately.
const { randomBytes } = require("node:crypto");
const schema = "CREATE TABLE IF NOT EXISTS fb_covers (offer_id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, image BYTEA NOT NULL)";
function takeCover(db, p) {
  if (!["offer", "cover"].includes(p.a) || !p.cover) return;
  const offer = p.a === "offer" ? db.offers.at(-1) : db.offers.find(o => o.id === +p.id);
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
module.exports = { schema, takeCover, saveCover, sendCover };
