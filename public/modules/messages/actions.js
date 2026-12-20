module.exports = function handle({ db, id, a, t, date, str, check, day }) {
  switch (a) {
    case "msg":
      check(t && t.id !== id && !t.locked);
      db.msgs.push({ owner: id, to: t.id, info: str("info"), date: day() });
      break;
  }
};
