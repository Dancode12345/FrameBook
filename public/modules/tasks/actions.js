module.exports = function handle({ db, p, id, a, pro, date, str, check }) {
  switch (a) {
    case "task":
      check(pro);
      db.tasks.push({
        owner: id,
        name: str("name"),
        date: str("date"),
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
