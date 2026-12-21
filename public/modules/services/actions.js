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
  function rememberCategory(offer) {
    for (const job of db.jobs)
      if (job.offer === offer.id) job.bookedType ??= offer.type;
  }
  function lastId() {
    return db.lastOfferId ??= db.offers.reduce((max, item) => Math.max(max, item.id), 0);
  }
  switch (a) {
    case "deleteOffer":
      check(o && o.owner === id, "Gói không còn tồn tại hoặc bạn không có quyền xoá.");
      lastId();
      rememberCategory(o);
      db.offers.splice(db.offers.indexOf(o), 1);
      break;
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
    case "editOffer": {
      const editing = a === "editOffer";
      if (editing) check(o && id === o.owner, "Bạn chỉ có thể sửa gói của mình.");
      check(pro && Number.isInteger(+p.type) && types[+p.type]);
      const fields = {
        title: str("title"),
        city: str("city"),
        info: str("info"),
        price: amount(),
        type: +p.type,
        ...(p.cover ? {cover: cover()} : {}),
      };
      if (editing) {
        // A later category change must not change pass eligibility of booked jobs.
        if (fields.type !== o.type) rememberCategory(o);
        Object.assign(o, fields);
      } else {
        db.lastOfferId = lastId() + 1;
        db.offers.push({ owner: id, id: db.lastOfferId, ...fields });
      }
      break;
    }
    case "hide":
      check(o && id === o.owner);
      o.hidden = !o.hidden;
      break;
  }
};
