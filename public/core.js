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
  ].map((name, id) => ({ id, name, role: "Photographer", verified: true, login: "demo"+id+"@frame.test" }));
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
    mail: [],
    tasks: [],
    log: [],
  };
}
function check(ok, msg = "Bạn không có quyền thực hiện thao tác này") {
  if (!ok) throw Error(msg);
}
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
// Neon loads the JSON state directly, without the SQLite migration.
function ensureCalendarIds(db) {
  if (db.nextTaskId != null && db.lastJobId != null) return;
  db.lastJobId ??= db.jobs.reduce((max, job) => Math.max(max, job.id), 0);
  db.nextTaskId ??= 0;
  for (const task of db.tasks) task.uid ??= db.nextTaskId++;
}
function visibleOffers(db, id) {
  const active = [], samples = [];
  for (const offer of db.offers) {
    const owner = db.users[offer.owner];
    if (!owner || (offer.hidden && owner.id !== id)) continue;
    if (!owner.locked) active.push(offer);
    else if (!offer.hidden && owner.id >= 0 && owner.id < 8 &&
             owner.login === `demo${owner.id}@frame.test`) {
      samples.push({ ...offer, sample: true });
    }
  }
  return active.concat(samples).map(({ likedBy = [], ...offer }) => ({
    ...offer, likes: likedBy.length, liked: likedBy.includes(id),
  }));
}
function view(db, u) {
  ensureCalendarIds(db);
  let id = u?.id,
    pro = !!u;
  return {
    me: u,
    mail: (db.mail || []).filter(m => m.owner === id),
    passed: db.jobs.filter(j => j.handoff?.from === id && u).map(j => ({
      id:j.id, title:j.title, date:j.date, start:j.start, end:j.end, city:j.city,
      customer:j.manual ? j.customer : db.users[j.client]?.name, manual:true,
      status:j.status, handoff:j.handoff, archived:true
    })),
    passedCount: u ? db.jobs.filter(j => j.handoff?.from === id).length : 0,
    users: db.users.map(({ id, name, role, verified, locked, bio, nickname, avatar }) => ({
      id,
      name,
      role,
      verified,
      locked,
      bio, nickname, avatar,
    })),
    appearance: db.appearance || {},
    offers: visibleOffers(db, id),
    jobs: db.jobs.flatMap((j) =>
      [j.owner, j.client].includes(id)
        ? [
            {
              ...j,
              transferred: !!j.handoff || !!j.invite,
              invite: j.owner === id ? j.invite : undefined,
              handoff: j.owner === id ? j.handoff : undefined,
              paid: received(db,j.id),
            },
          ]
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
    goals: db.goals?.[id] || {},
    budgets: db.budgets?.[id] || {},
    tasks: db.tasks.filter((t) => t.owner === id),
    msgs: db.msgs.filter((m) => [m.owner, m.to].includes(id)),
    reviews: db.reviews,
  };
}

function migrate(db) {
  db.mail ??= [];
  for (const j of db.jobs) {
    for (const key of ["pass","candidate","ready","previous","fee","passedBy"]) delete j[key];
  }
  db.log = (db.log || []).filter(l => !["take","approve","reject","transfer"].includes(l.a) && !(l.a === "pass" && !l.direct));
  for (const user of db.users) user.role = "Photographer";
  db.reviews ??= (db.posts || []).filter((post) => Number.isInteger(post.pro));
  ensureCalendarIds(db);
  return db;
}
const handlers = new Map();
if (typeof module !== "undefined" || typeof offlineRules !== "undefined") {
  const load =
    typeof module !== "undefined" ? require : (path) => offlineRules[path];
  ["profile","bio", "payout"].forEach((key) =>
    handlers.set(key, load("./modules/auth/actions")),
  );
  ["offer", "editOffer", "deleteOffer", "hide", "cover", "likeOffer"].forEach((key) =>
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
  ["pass","accept","decline","withdraw","readMail"].forEach((key) =>
    handlers.set(key, load("./modules/pass/actions")),
  );
  ["goal","budget", "void", "cash"].forEach((key) =>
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
  ensureCalendarIds(db);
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

  const handle = handlers.get(a);
  check(handle && pro, "Thao tác không hợp lệ");
  const financial = a === "cash" || a === "void";
  const oldEntry = financial && p.uid && db.cash[db.cash.length-Number(p.uid)];
  if (financial) {
    check(!db.jobs.some(x => x.invite && (x.id === +p.job || x.id === oldEntry?.job)), "Hãy xử lý lời mời trước.");
  }
  if (["settle","next","move","cancel"].includes(a)) {
    check(!j?.invite, "Hãy thu hồi lời mời trước.");
    if (j?.handoff) check(own && a === "settle" && p.state === "complete" && j.status === 1,
      "Lịch đã chuyển chỉ có thể hoàn thành một lần.");
  }
  function send(owner, job, text, invitation) {
    db.mail.unshift({id:db.mail.length+1,owner,text,at:Date.now(),read:false,
      job:job.id,title:job.title,date:job.date,start:job.start,end:job.end,
      city:job.city,customer:job.manual ? job.customer : db.users[job.client]?.name,
      invitation});
  }
  const before = j && [j.status,received(db,j.id)].join("/");
  handle({
    send,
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
    check,
    day,
    validDate,
    received,
    depositFor,
    types,
  });
  if (["manual","book"].includes(a)) {
    const created=db.jobs.at(-1);
    send(created.owner,created,a==="manual"?"Đã tạo lịch":"Yêu cầu đặt lịch mới");
    if (created.client !== created.owner) send(created.client,created,"Đã gửi yêu cầu đặt lịch");
  }
  if (j && (["cancel","settle","next","move"].includes(a)) &&
      (a==="move" || before !== [j.status,received(db,j.id)].join("/"))) {
    const label=a==="move"?"Đã sửa lịch":j.status<0?"Đã huỷ":j.status===4?"Hoàn thành":
      j.status===2?"Đang thực hiện":j.status===3?"Hậu kỳ":received(db,j.id)>0?"Đã cọc":"Đã nhận lịch";
    for (const who of new Set([j.owner,j.client,j.handoff?.from].filter(Number.isInteger)))
      send(who,j,label);
  }
  db.log.unshift({ direct:true, date: day(), owner: id, a, ref: p.id || p.to || "" });
}
if (typeof module !== "undefined")
  module.exports = { migrate, seed, view, act, check };
