const types =
  typeof module !== "undefined"
    ? require("./modules/catalog/filters").serviceNames
    : serviceNames;
const day = (n = 0) =>
  new Date(Date.now() + 25200000 + n * 86400000).toISOString().slice(0, 10);
function depositFor(price, percent) {
  return Math.round((price * percent) / 100);
}
function seed() {
  let users = [
    "Minh Anh",
    "Duy Đan",
    "Mộc Studio",
    "Lens House",
    "Bảo Minh",
    "An Nhiên",
    "Quang Vũ",
    "Trần Hải",
  ].map((name, id) => ({ id, name, role: "Photographer", verified: true }));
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
    reviews: [],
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
      (c !== exclude && !c.void && c.job === job && (c.price > 0 || c.refund)
        ? c.price
        : 0),
    0,
  );
function view(db, u) {
  let id = u?.id,
    pro = !!u;
  return {
    me: u,
    passedCount: u
      ? db.jobs.filter(
          (j) => j.offer && (j.previous === id || j.passedBy?.includes(id)),
        ).length
      : 0,
    users: db.users.map(({ id, name, role, verified, locked, bio }) => ({
      id,
      name,
      role,
      verified,
      locked,
      bio,
    })),
    offers: db.offers.filter(
      (o) => o.owner === id || (!o.hidden && !db.users[o.owner].locked),
    ),
    jobs: db.jobs.flatMap((j) =>
      [j.owner, j.client].includes(id)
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
    reviews: db.reviews,
  };
}

function migrate(db) {
  for (const user of db.users) user.role = "Photographer";
  db.reviews ??= (db.posts || []).filter((post) => Number.isInteger(post.pro));
  db.lastJobId ??= db.jobs.reduce((max, job) => Math.max(max, job.id), 0);
  db.nextTaskId ??= 0;
  for (const task of db.tasks) task.uid ??= db.nextTaskId++;
  return db;
}
const handlers = new Map();
if (typeof module !== "undefined" || typeof offlineRules !== "undefined") {
  const load =
    typeof module !== "undefined" ? require : (path) => offlineRules[path];
  ["bio", "payout"].forEach((key) =>
    handlers.set(key, load("./modules/auth/actions")),
  );
  ["offer", "hide"].forEach((key) =>
    handlers.set(key, load("./modules/services/actions")),
  );
  [
    "settle",
    "manual",
    "move",
    "book",
    "block",
    "cancel",
    "deleteSchedule",
    "next",
    "album",
    "review",
  ].forEach((key) => handlers.set(key, load("./modules/schedule/actions")));
  ["pass", "take", "approve", "reject", "transfer"].forEach((key) =>
    handlers.set(key, load("./modules/pass/actions")),
  );
  ["budget", "void", "cash"].forEach((key) =>
    handlers.set(key, load("./modules/finance/actions")),
  );
  ["msg"].forEach((key) =>
    handlers.set(key, load("./modules/messages/actions")),
  );
  ["task", "done", "deleteTask"].forEach((key) =>
    handlers.set(key, load("./modules/tasks/actions")),
  );
}
function act(db, u, p) {
  check(u && !u.locked, "Vui lòng đăng nhập");
  let id = u.id,
    a = p.a,
    pro = u.role === "Photographer",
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
  const handle = handlers.get(a);
  check(handle && pro, "Thao tác không hợp lệ");
  handle({
    db,
    u,
    p,
    id,
    a,
    pro,
    j,
    o,
    t,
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
    types,
  });
  db.log.unshift({ date: day(), owner: id, a, ref: p.id || p.to || "" });
}
if (typeof module !== "undefined")
  module.exports = { migrate, seed, view, act, check };
