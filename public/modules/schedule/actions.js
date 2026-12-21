module.exports = function handle({
  db,
  p,
  id,
  a,
  pro,
  j,
  o,
  own,
  client,
  price,
  date,
  start,
  end,
  str,
  amount,
  free,
  check,
  day,
  validDate,
  received,
  depositFor,
}) {
  function nextJobId() {
    db.lastJobId ??= db.jobs.reduce((max, job) => Math.max(max, job.id), 0);
    return ++db.lastJobId;
  }
  // Ghi chênh lệch theo số đã nhận, không sửa lịch sử thu chi cũ.
  function adjust(target, category) {
    const paid = received(db, j.id);
    const delta = target - paid;
    if (!delta) return;
    if (delta > 0) {
      db.cash.unshift({
        owner: id,
        job: j.id,
        date: day(),
        price: delta,
        category,
        name: category + " • " + j.title,
        automatic: true,
      });
      return;
    }
    // Nếu đã pass lịch, hoàn đúng số tiền từng người từng nhận.
    const balances = new Map();
    for (const c of db.cash)
      if (!c.void && c.job === j.id && (c.price > 0 || c.refund))
        balances.set(c.owner, (balances.get(c.owner) || 0) + c.price);
    let left = -delta;
    for (const [owner, value] of balances) {
      const amount = Math.min(left, value);
      if (amount > 0)
        db.cash.unshift({
          owner,
          job: j.id,
          date: day(),
          price: -amount,
          category: "Hoàn tiền",
          name: "Hoàn tiền • " + j.title,
          automatic: true,
          refund: true,
        });
      left -= amount;
      if (!left) break;
    }
  }
  switch (a) {
    case "settle": {
      check(
        own && j.offer && j.status >= 1 && !j.pass,
        "Không thể cập nhật lịch này",
      );
      check(["unpaid", "deposit", "complete"].includes(p.state));
      const paid = received(db, j.id);
      if (p.expected !== undefined)
        check(
          p.expected === paid &&
            p.expectedPrice === j.price &&
            p.expectedStatus === j.status,
          "Lịch đã thay đổi. Hãy tải lại trang.",
        );
      const due =
        j.depositDue || (paid > 0 && paid < j.price ? paid : Number(p.deposit));
      if (p.state === "deposit")
        check(
          Number.isSafeInteger(due) && due > 0 && due <= j.price,
          "Hãy nhập số tiền cọc hợp lệ",
        );
      if (j.status === 4 && p.state !== "complete") free(id, j);
      if (p.state === "deposit" && !j.depositDue) j.depositDue = due;
      if (p.state === "complete" && !j.depositDue && paid > 0 && paid < j.price)
        j.depositDue = paid;
      adjust(
        p.state === "complete" ? j.price : p.state === "deposit" ? due : 0,
        p.state === "complete" ? "Tiền công" : "Đặt cọc",
      );
      j.status = p.state === "complete" ? 4 : 1;
      j.settled = true;
      break;
    }
    case "manual":
    case "move": {
      check(
        pro &&
          (a === "manual" ||
            (own && !j.pass && j.status === 1 && (j.manual || !j.offer))),
      );
      check(
        validDate(date) &&
          [start, end].every(
            (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
          ) &&
          start < end,
        "Ngày hoặc giờ không hợp lệ",
      );
      let data = {
        date,
        start,
        end,
        note: String(p.note || "")
          .trim()
          .slice(0, 600),
      };
      free(id, { ...data, id: a === "move" ? j.id : undefined });
      if (a === "move" && !j.offer) {
        Object.assign(j, data);
        break;
      }
      const total = amount();
      const phone = String(p.phone ?? j?.phone ?? "").trim();
      check(
        (a === "move" && !j.phone && !phone) ||
          (phone.length <= 25 &&
            /^\+?\d{8,15}$/.test(phone.replace(/[ .()-]/g, ""))),
        "Số điện thoại cần từ 8 đến 15 chữ số",
      );
      const rate = a === "move" ? j.depositRate : p.depositRate;
      check(
        rate == null || [10, 20, 30].includes(rate),
        "Tỷ lệ cọc không hợp lệ",
      );
      const target =
        rate != null
          ? depositFor(total, rate)
          : a === "move"
            ? (j.depositDue ?? 0)
            : Number(p.deposit ?? 0);
      check(
        Number.isSafeInteger(target) &&
          target >= 0 &&
          target <= total &&
          (a !== "move" || received(db, j.id) <= total),
        "Giá trị lịch phải đủ bù khoản cọc và số tiền đã thu",
      );
      const deposit = a === "manual" && p.depositReceived === true ? target : 0;
      Object.assign(data, {
        title: str("title"),
        customer: str("customer"),
        phone,
        city: String(p.city ?? j?.city ?? "")
          .trim()
          .slice(0, 600),
        price: total,
        depositRate: rate ?? null,
        depositDue: target,
      });
      if (a === "move") {
        Object.assign(j, data);
        break;
      }
      let b = {
        ...data,
        id: nextJobId(),
        owner: id,
        client: id,
        manual: true,
        status: 1,
        offer: -1,
      };
      db.jobs.push(b);
      if (deposit)
        db.cash.unshift({
          owner: id,
          price: deposit,
          date: day(),
          job: b.id,
          name: "Cọc • " + data.title,
          category: "Đặt cọc",
          automatic: true,
        });
      break;
    }
    case "book":
    case "block": {
      let block = a === "block";
      check(
        block
          ? pro
          : o && !o.hidden && o.owner !== id && !db.users[o.owner].locked,
      );
      check(
        /^\d{4}-\d\d-\d\d$/.test(date) &&
          validDate(date) &&
          date >= day() &&
          Date.parse(date + "T" + start + ":00+07:00") > Date.now() &&
          [start, end].every((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) &&
          start < end,
        "Kiểm tra lại ngày và giờ",
      );
      let b = {
        date,
        start,
        end,
        client: id,
        owner: block ? id : o.owner,
        title: block ? "Bận" : o.title,
        city: block ? "" : o.city,
        offer: block ? 0 : o.id,
        price: block ? 0 : o.price,
        note: str("note"),
        status: block ? 1 : 0,
        id: nextJobId(),
      };
      free(b.owner, b);
      db.jobs.push(b);
      break;
    }
    case "deleteSchedule":
      check(own && client && j.manual && !j.pass && j.previous == null &&
        !j.passedBy?.length && [-1, 1].includes(j.status),
        "Chỉ có thể xoá lịch tự tạo chưa bàn giao.");
      check(!db.cash.some((entry) => entry.job === j.id),
        "Lịch có giao dịch. Hãy dùng Huỷ lịch hoàn tiền.");
      db.jobs.splice(db.jobs.indexOf(j), 1);
      break;
    case "cancel":
      check(
        (own && j.offer && j.status >= 0) ||
          ((own || client) && [0, 1].includes(j.status)),
      );
      if (j.offer) {
        const paid = received(db, j.id);
        if (p.expected !== undefined)
          check(p.expected === paid, "Số tiền đã thay đổi. Hãy tải lại trang.");
        check(
          !paid || (own && p.expected === paid),
          "Chủ lịch cần xác nhận số tiền hoàn.",
        );
        adjust(0);
      }
      j.status = -1;
      delete j.pass;
      delete j.ready;
      delete j.candidate;
      break;
    case "next":
      check(own && j.offer && j.status >= 0 && j.status < 4 && !j.pass);
      if (!j.status) free(id, j);
      if (j.status === 3) {
        adjust(j.price, "Tiền công");
        j.settled = true;
      }
      j.status++;
      break;
    case "album":
      check(
        own && j.offer && /^https:\/\//i.test(str("info")),
        "Cần đường dẫn HTTPS",
      );
      j.link = p.info;
      break;
    case "review":
      check(
        client &&
          !j.manual &&
          j.status === 4 &&
          !j.rating &&
          [1, 2, 3, 4, 5].includes(+p.rating),
      );
      j.rating = +p.rating;
      db.reviews.unshift({
        owner: id,
        name: "Đánh giá • " + db.users[j.owner].name + " • " + j.rating + " ★",
        info: str("info"),
        pro: j.owner,
      });
      break;
  }
};
