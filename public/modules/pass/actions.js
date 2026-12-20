module.exports = function handle({
  db,
  id,
  a,
  pro,
  j,
  own,
  client,
  price,
  amount,
  free,
  check,
}) {
  switch (a) {
    case "pass":
      check(
        own &&
          j.status === 1 &&
          j.offer &&
          !j.pass &&
          !j.manual &&
          db.offers[j.offer - 1].type !== 5 &&
          amount() <= j.price,
        "Không thể pass lịch hoặc giá quá cao",
      );
      j.pass = price;
      break;
    case "take":
      check(j?.pass && !own && !client && pro && j.candidate == null);
      free(id, j);
      j.candidate = id;
      break;
    case "approve":
      check(own && j.pass && j.candidate != null);
      j.ready = true;
      break;
    case "reject":
      check((own || client) && j.pass);
      delete j.pass;
      delete j.candidate;
      delete j.ready;
      break;
    case "transfer":
      check(
        client &&
          j.ready &&
          j.pass &&
          j.status === 1 &&
          !db.users[j.candidate].locked,
      );
      free(j.candidate, j);
      j.passedBy = [
        ...new Set(
          [...(j.passedBy || []), j.previous, j.owner].filter(Number.isInteger),
        ),
      ];
      j.previous = j.owner;
      j.fee = j.pass;
      j.owner = j.candidate;
      delete j.pass;
      delete j.ready;
      delete j.candidate;
      break;
  }
};
