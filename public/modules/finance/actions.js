module.exports = function handle({
  db,
  p,
  id,
  a,
  pro,
  price,
  date,
  str,
  amount,
  check,
  day,
  validDate,
  received,
}) {
  switch (a) {
    case "goal":
    case "budget": {
      check(
        pro &&
          validDate(p.month + "-01") &&
          Number.isSafeInteger(price) &&
          price >= 0 &&
          price <= 1e11,
        "Hạn mức không hợp lệ",
      );
      const data = db[a==="goal"?"goals":"budgets"] ??= {};
      data[id] ??= {};
      data[id][p.month] = price;
      break;
    }
    case "void":
    case "cash": {
      check(pro);
      let old = p.uid ? db.cash[db.cash.length - Number(p.uid)] : null;
      if (p.uid || a === "void") {
        check(old && old.owner === id && !old.void);
        const linked = db.jobs.find((x) => x.id === old.job);
        check(
          !old.automatic &&
            !(
              old.price > 0 &&
              linked &&
              (linked.settled || linked.status === -1 || linked.owner !== id)
            ),
          "Khoản thu này gắn với trạng thái lịch.",
        );
      }
      if (a === "void") {
        old.void = true;
        break;
      }
      let job = Number(p.job || 0),
        b = db.jobs.find((x) => x.id === job);
      check(job === 0 || (b && b.owner === id && b.offer));
      check(
        validDate(date) && date <= day(),
        "Ngày giao dịch phải có thật và không nằm trong tương lai",
      );
      check(["Thu", "Chi"].includes(p.out), "Loại giao dịch không hợp lệ");
      const signed = amount() * (p.out === "Chi" ? -1 : 1);
      if (b && signed > 0)
        check(
          b.status >= 1 &&
            !b.settled &&
            received(db, job, old) + signed <= b.price,
          "Lịch chưa xác nhận, đã hủy hoặc số tiền vượt giá trị lịch",
        );
      let entry = {
        owner: id,
        job,
        date,
        name: str("name"),
        price: signed,
        category: String(p.category || "Khác").slice(0, 50),
      };
      if (old) Object.assign(old, entry);
      else db.cash.unshift(entry);
      break;
    }
  }
};
