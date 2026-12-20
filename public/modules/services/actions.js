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
  switch (a) {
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
      });
      break;
    case "hide":
      check(o && id === o.owner);
      o.hidden = !o.hidden;
      break;
  }
};
