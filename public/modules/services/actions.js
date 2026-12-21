module.exports = function handle({
  db,
  p,
  id,
  a,
  pro,
  o,
  price,
  str,
  amount,
  check,
  types,
}) {
  function cover() {
    check(typeof p.cover === "string" && p.cover.length <= 220000 &&
      /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(p.cover),
      "Ảnh không hợp lệ hoặc quá lớn.");
    return p.cover;
  }
  switch (a) {
    case "likeOffer": {
      check(o && !o.hidden && !db.users[o.owner].locked && typeof p.liked === "boolean");
      const ids = new Set(o.likedBy);
      if (p.liked) ids.add(id);
      else ids.delete(id);
      o.likedBy = [...ids];
      break;
    }
    case "cover":
      check(o && id === o.owner);
      o.cover = cover();
      break;
    case "offer":
      check(pro && types[+p.type]);
      db.offers.push({
        owner: id,
        id: db.offers.length + 1,
        title: str("title"),
        city: str("city"),
        info: str("info"),
        price: amount(),
        type: +p.type,
        ...(p.cover ? {cover: cover()} : {}),
      });
      break;
    case "hide":
      check(o && id === o.owner);
      o.hidden = !o.hidden;
      break;
  }
};
