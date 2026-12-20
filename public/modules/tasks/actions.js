module.exports = function handle({
  db,
  p,
  id,
  a,
  pro,
  validDate,
  date,
  str,
  check,
}) {
  switch (a) {
    case "task":
      check(
        pro &&
          validDate(date) &&
          typeof p.time === "string" &&
          /^([01]\d|2[0-3]):[0-5]\d$/.test(p.time),
        "Ngày hoặc thời gian không hợp lệ",
      );
      db.tasks.push({
        owner: id,
        name: str("name"),
        date,
        time: p.time,
        place: str("place"),
        done: false,
      });
      break;
    case "done": {
      let b = db.tasks.filter((x) => x.owner === id)[+p.id];
      check(b);
      b.done = !b.done;
      break;
    }
  }
};
