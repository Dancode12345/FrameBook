const roles = [
    "Khách hàng",
    "Nhiếp ảnh gia",
    "Studio",
    "Đối tác",
    "Quản trị viên",
  ],
  types = ["Ảnh cưới", "Chân dung", "Kỷ yếu", "Sự kiện", "Cặp đôi", "Cho thuê"],
  cities = [
    "Đà Nẵng",
    "Hội An",
    "Huế",
    "Nha Trang",
    "Hà Nội",
    "TP. Hồ Chí Minh",
  ];
const day = (n = 0) =>
  new Date(Date.now() + 25200000 + n * 86400000).toISOString().slice(0, 10);
function seed() {
  let users = [
    "Minh Anh",
    "Duy Đan",
    "Mộc Studio",
    "Lens House",
    "Admin",
    "An Nhiên",
    "Quang Vũ",
    "Trần Hải",
  ].map((name, id) => ({ id, name, role: id < 5 ? id : 1, verified: true }));
  let offers = [1, 4, 2, 3, 0, 5, 5].map((type, i) => ({
    id: i + 1,
    type,
    owner: [5, 1, 2, 6, 7, 3, 3][i],
    title: [
      "Chân dung nàng thơ",
      "Chiều bên biển",
      "Thanh xuân rực rỡ",
      "Đêm nhạc & sân khấu",
      "Ngày chung đôi",
      "Máy ảnh mirrorless",
      "Bộ đèn sân khấu",
    ][i],
    city: i === 1 ? "Hội An" : "Đà Nẵng",
    price: [850, 1500, 3200, 2800, 5500, 450, 600][i] * 1000,
    info: [
      "15 ảnh chỉnh màu • 1 trang phục",
      "25 ảnh hậu kỳ • Chụp ngoại cảnh",
      "Ảnh tập thể và cá nhân • Tối đa 35 bạn",
      "100 ảnh sự kiện • Bàn giao sau 3 ngày",
      "50 ảnh chỉnh màu • 2 địa điểm",
      "Kèm pin dự phòng và thẻ nhớ",
      "4 đèn LED • Kèm chân đèn",
    ][i],
  }));
  return {
    users,
    offers,
    jobs: [
      {
        id: 1,
        owner: 1,
        client: 0,
        offer: 2,
        title: offers[1].title,
        city: "Hội An",
        date: day(2),
        start: "15:00",
        end: "17:00",
        price: 1500000,
        status: 1,
        note: "Bãi biển An Bàng",
      },
      {
        id: 2,
        owner: 2,
        client: 0,
        offer: 3,
        title: offers[2].title,
        city: "Đà Nẵng",
        date: day(5),
        start: "07:00",
        end: "11:00",
        price: 3200000,
        status: 1,
        pass: 2800000,
        note: "Chụp tại trường",
      },
    ],
    cash: [
      {
        owner: 1,
        job: 1,
        date: day(),
        price: 500000,
        category: "Đặt cọc",
        name: "Cọc • Chiều bên biển",
      },
      {
        owner: 1,
        date: day(),
        price: -150000,
        category: "Thiết bị",
        name: "Thuê đèn",
      },
    ],
    posts: [],
    msgs: [],
    tasks: [],
    log: [],
  };
}
function check(ok, msg = "Bạn không có quyền thực hiện thao tác này") {
  if (!ok) throw Error(msg);
}
const busy = (db, id, date, start, end, skip) =>
  db.jobs.some(
    (j) =>
      j.id !== skip &&
      j.owner === id &&
      j.date === date &&
      j.status > 0 &&
      j.status < 4 &&
      j.start < end &&
      start < j.end,
  );
function validDate(d) {
  return (
    typeof d === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
  );
}
const received = (db, job, exclude) =>
  db.cash.reduce(
    (sum, c) =>
      sum +
      (c !== exclude && !c.void && c.job === job && c.price > 0 ? c.price : 0),
    0,
  );
function view(db, u) {
  let id = u?.id,
    admin = u?.role === 4,
    pro = [1, 2].includes(u?.role);
  return {
    me: u,
    users: db.users.map(({ id, name, role, verified, locked, bio }) => ({
      id,
      name,
      role,
      verified,
      locked,
      bio,
    })),
    offers: db.offers.filter(
      (o) =>
        admin || o.owner === id || (!o.hidden && !db.users[o.owner].locked),
    ),
    jobs: db.jobs.flatMap((j) =>
      [j.owner, j.client].includes(id) || admin
        ? [
            {
              ...j,
              paid: received(db, j.id),
            },
          ]
        : j.pass && pro
          ? [{ ...j, note: "", client: null, link: null }]
          : j.status > 0 && j.status < 4
            ? [
                {
                  owner: j.owner,
                  date: j.date,
                  start: j.start,
                  end: j.end,
                  status: j.status,
                },
              ]
            : [],
    ),
    cash: db.cash
      .map((c, i) => ({ ...c, uid: db.cash.length - i }))
      .filter((c) => c.owner === id && !c.void),
    budgets: db.budgets?.[id] || {},
    tasks: db.tasks.filter((t) => t.owner === id),
    msgs: db.msgs.filter((m) => [m.owner, m.to].includes(id)),
    posts: db.posts,
    log: admin ? db.log : [],
  };
}
function act(db, u, p) {
  check(u && !u.locked, "Vui lòng đăng nhập");
  let id = u.id,
    a = p.a,
    admin = u.role === 4,
    pro = [1, 2, 3].includes(u.role),
    j = db.jobs.find((x) => x.id === +p.id),
    o = db.offers.find((x) => x.id === +p.id),
    t = db.users[+p.to],
    own = j && j.owner === id,
    client = j && j.client === id,
    price = +p.price,
    date = p.date,
    start = p.start,
    end = p.end;
  const str = (k) => {
    let v = String(p[k] || "").trim();
    check(v && v.length <= 600, "Vui lòng nhập đủ thông tin, tối đa 600 ký tự");
    return v;
  };
  function amount() {
    check(
      Number.isSafeInteger(price) && price > 0 && price <= 1e11,
      "Số tiền không hợp lệ",
    );
    return price;
  }
  function free(who, b) {
    check(
      !busy(db, who, b.date, b.start, b.end, b.id),
      "Khung giờ đã có lịch. Vui lòng chọn giờ khác.",
    );
  }
  switch (a) {
    case "bio":
      u.bio = str("info");
      break;
    case "offer":
      check(pro && types[+p.type] && (u.role !== 3 || +p.type === 5));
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
      check(o && (admin || id === o.owner));
      o.hidden = !o.hidden;
      break;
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
      let total = amount(),
        deposit = a === "manual" ? Number(p.deposit || 0) : 0;
      check(
        Number.isSafeInteger(deposit) &&
          deposit >= 0 &&
          deposit <= total &&
          (!j || received(db, j.id) <= total),
        "Giá trị lịch phải đủ bù khoản đã thu",
      );
      Object.assign(data, {
        title: str("title"),
        customer: str("customer"),
        city: str("city"),
        price: total,
      });
      if (a === "move") {
        Object.assign(j, data);
        break;
      }
      let b = {
        ...data,
        id: db.jobs.length + 1,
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
        id: db.jobs.length + 1,
      };
      free(b.owner, b);
      db.jobs.push(b);
      break;
    }
    case "cancel":
      check((own || client || admin) && [0, 1].includes(j.status));
      j.status = -1;
      delete j.pass;
      delete j.ready;
      delete j.candidate;
      break;
    case "next":
      check(own && j.offer && j.status >= 0 && j.status < 4 && !j.pass);
      if (!j.status) free(id, j);
      j.status++;
      break;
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
      check(
        j?.pass &&
          !own &&
          !client &&
          [1, 2].includes(u.role) &&
          j.candidate == null,
      );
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
      j.previous = j.owner;
      j.fee = j.pass;
      j.owner = j.candidate;
      delete j.pass;
      delete j.ready;
      delete j.candidate;
      break;
    case "budget": {
      check(
        pro &&
          validDate(p.month + "-01") &&
          Number.isSafeInteger(price) &&
          price >= 0 &&
          price <= 1e11,
        "Hạn mức không hợp lệ",
      );
      db.budgets ??= {};
      db.budgets[id] ??= {};
      db.budgets[id][p.month] = price;
      break;
    }
    case "void":
    case "cash": {
      check(pro);
      let old = p.uid ? db.cash[db.cash.length - Number(p.uid)] : null;
      if (p.uid || a === "void") check(old && old.owner === id && !old.void);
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
          b.status >= 1 && received(db, job, old) + signed <= b.price,
          "Lịch chưa xác nhận, đã hủy hoặc số tiền vượt công nợ",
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
      db.posts.unshift({
        owner: id,
        name: "Đánh giá • " + db.users[j.owner].name + " • " + j.rating + " ★",
        info: str("info"),
        pro: j.owner,
      });
      break;
    case "post":
      db.posts.unshift({ owner: id, name: str("name"), info: str("info") });
      break;
    case "remove":
      check(admin);
      db.posts.splice(+p.id, 1);
      break;
    case "msg":
      check(t && t.id !== id && !t.locked);
      db.msgs.push({ owner: id, to: t.id, info: str("info"), date: day() });
      break;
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
    case "locked":
    case "verified":
      check(admin && t && t.id !== id);
      t[a] = !t[a];
      break;
    default:
      throw Error("Thao tác không hợp lệ");
  }
  db.log.unshift({ date: day(), owner: id, a, ref: p.id || p.to || "" });
}
if (typeof module !== "undefined") module.exports = { seed, view, act, check };
