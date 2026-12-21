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
      db.nextTaskId ??= 0;
      db.tasks.push({
        uid: db.nextTaskId++,
        owner: id,
        name: str("name"),
        date,
        time: p.time,
        place: str("place"),
        done: false,
      });
      break;
    case "deleteTask": {
      const index = db.tasks.findIndex(
        (task) => task.owner === id && task.uid === p.uid,
      );
      check(Number.isInteger(p.uid) && index >= 0, "Công việc không còn tồn tại.");
      db.tasks.splice(index, 1);
      break;
    }
    case "done": {
      let b = db.tasks.filter((x) => x.owner === id)[+p.id];
      check(b && (p.uid === undefined || b.uid === p.uid), "Hãy tải lại danh sách công việc.");
      b.done = !b.done;
      break;
    }
  }
};
