const $ = (s) => document.querySelector(s),
  pop = $("#pop"),
  demo = location.protocol === "file:",
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;"),
  icon = (x) => `<i data-lucide="${x}"></i>`,
  icons = () => lucide.createIcons(),
  money = (n) => n.toLocaleString("vi-VN") + " ₫",
  fmt = (s) => s.split("-").reverse().join("/"),
  btn = (label, cmd, c = "soft") =>
    `<button type="button" class="${c}" onclick="${cmd}">${label}</button>`,
  go = (label, page, c = "plain") => btn(label, `nav('${page}')`, c),
  title = (s, r = "") => `<div class="row"><h2>${s}</h2>${r}</div>`,
  empty = '<div class="panel">Chưa có dữ liệu phù hợp.</div>',
  nameOf = (id) => esc(db.users[id]?.name),
  pic = (n) => `<img src="${n}.webp" alt="${types[n]}">`;
let db,
  u,
  page = "home",
  filter = {},
  slide = 0,
  timer,
  month = day().slice(0, 7),
  fav = JSON.parse(localStorage.fbFav || "[]"),
  sample = seed(),
  persona = null;
function notify(s) {
  $("#toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3400);
}
async function api(p, after) {
  try {
    let result;
    if (demo) {
      if (p.a === "login")
        persona =
          sample.users[Number(p.email.match(/^demo([0-7])@frame.test$/)?.[1])];
      else if (p.a === "logout") persona = null;
      else if (p.a === "signup")
        throw Error(
          "Chạy bản máy chủ để đăng ký. Bản xem thử dùng tài khoản mẫu.",
        );
      else if (p.a !== "read") act(sample, persona, p);
      result = view(sample, persona);
    } else
      result = await (
        await fetch("/api", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(p),
        })
      ).json();
    if (result.error) throw Error(result.error);
    let fresh = !db;
    db = result;
    u = db.me;
    if (fresh && pro()) page = "desk";
    if (p.a === "manual" || p.a === "move") {
      filter = { date: p.date };
      page = "jobs";
      shift = monthDistance(p.date);
    }
    if (p.a === "budget") month = p.month;
    if (p.a === "cash") {
      month = p.date.slice(0, 7);
      financeFilter = {};
    }
    pop.close();
    if (after) nav(after);
    else render();
    if (p.a !== "read") notify("Đã cập nhật thành công");
  } catch (e) {
    notify(e.message);
    if (pop.open) {
      let err = pop.querySelector(".err");
      if (err) err.textContent = e.message;
    }
  }
}
function nav(k) {
  shift = 0;
  financeFilter = {};
  pop.close();
  filter = {};
  page = k;
  render();
  scrollTo(0, 0);
}
function modal(html) {
  pop.innerHTML =
    btn(icon("x"), "pop.close()", "close") + html + '<div class="err"></div>';
  pop.showModal();
  pop.scrollTop = 0;
  icons();
}
const field = (label, k, type = "text", value = "", attr = "") =>
    `<label>${label}<input name="${k}" type="${type}" value="${esc(value)}" required ${attr}></label>`,
  sel = (label, k, list, val = "", opt = false) =>
    `<label>${label}<select name="${k}" ${opt ? "" : "required"}>${list
      .map((item, i) => {
        let [v, n] = Array.isArray(item) ? item : [i, item];
        return `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(n)}</option>`;
      })
      .join("")}</select></label>`,
  form = (a, fields, label = "Lưu thay đổi", id = "", after = "") =>
    `<form onsubmit="event.preventDefault();api({a:'${a}',id:'${id}',...Object.fromEntries(new FormData(this))},'${after}')">${fields}<button>${label}</button></form>`,
  info = (label) =>
    `<label>${label}<textarea name="info" maxlength="600" required></textarea></label>`,
  amount = () => field("Số tiền (đồng)", "price", "number", "", "min=1"),
  dateField = () =>
    field("Ngày", "date", "date", filter.date || day(1), "min=" + day()),
  hours = () =>
    dateField() +
    '<div class="pair">' +
    field("Bắt đầu", "start", "time", "08:00") +
    field("Kết thúc", "end", "time", "10:00") +
    "</div>";
function login(sign = false) {
  modal(
    `<h2>${sign ? "Tạo tài khoản" : "Chào mừng trở lại"}</h2>` +
      (demo
        ? "Bản xem thử • Chọn vai trò bên dưới."
        : form(
            sign ? "signup" : "login",
            (sign
              ? field("Họ tên", "name") +
                sel("Vai trò", "role", roles.slice(0, 4))
              : "") +
              field("Email", "email", "email") +
              field("Mật khẩu", "pass", "password", "", "minlength=8"),
            sign ? "Đăng ký" : "Đăng nhập",
            "",
            "desk",
          ) +
          btn(
            sign ? "Đã có tài khoản? Đăng nhập" : "Tạo tài khoản mới",
            `login(${!sign})`,
            "plain",
          )) +
      '<h3>Trải nghiệm theo vai trò</h3><div class="actions">' +
      [...roles, "An Nhiên", "Quang Vũ", "Trần Hải"]
        .map((r, i) => btn(r, `as(${i})`))
        .join("") +
      "</div>",
  );
}
function as(i) {
  api(
    { a: "login", email: "demo" + i + "@frame.test", pass: "Framebook!26" },
    "desk",
  );
}
const brand = () => go(icon("aperture") + "FrameBook", "home", "brand");
function header() {
  return `<header>${brand()}<nav>${[
    ["Trang chủ", "home"],
    ["Nhiếp ảnh gia", "find"],
    ["Pass lịch", "pass"],
    ["Cho thuê", "rent"],
    ["Cộng đồng", "post"],
  ]
    .map(([l, k]) => go(l, k, k === page ? "active" : "plain"))
    .join(
      "",
    )}</nav><div class="actions">${go(icon("heart"), "fav", "plain")}${u ? go(icon("layout-dashboard") + " Không gian làm việc", "desk", "dark") : btn("Đăng nhập", "login()", "plain") + btn("Đăng ký", "login(true)", "dark")}${btn(icon("menu"), "menu()", "mobile")}</div></header>`;
}
function menu() {
  modal(
    `<h2>FrameBook</h2><div class="stack">${go("Trang chủ", "home") + go("Nhiếp ảnh gia", "find") + go("Cho thuê", "rent") + go("Cộng đồng", "post") + go("Yêu thích", "fav") + links()}</div>`,
  );
}
function search() {
  return `<form class="search" onsubmit="event.preventDefault();filter=Object.fromEntries(new FormData(this));page='find';render();scrollTo(0,0)">
<div>${icon("camera") + sel("Dịch vụ", "type", [["", "Tất cả dịch vụ"], ...types.slice(0, 5).map((x, i) => [i, x])], filter.type, true)}</div>
<div>${icon("map-pin") + sel("Địa điểm", "city", [["", "Mọi khu vực"], ...[...new Set(cities.concat(db.offers.map((x) => x.city)))].map((x) => [x, x])], filter.city, true)}</div>
<div>${icon("calendar-days")}<label>Ngày chụp<input name="date" type="date" min="${day()}" value="${filter.date || ""}"></label></div>
<div>${
    icon("wallet") +
    sel(
      "Ngân sách",
      "price",
      [
        ["", "Mọi mức giá"],
        [1000000, "Đến 1 triệu"],
        [3000000, "Đến 3 triệu"],
        [5000000, "Đến 5 triệu"],
      ],
      filter.price,
      true,
    )
  }</div><button>${icon("search")} Tìm kiếm</button></form>`;
}
function heart(id) {
  fav = fav.includes(id) ? fav.filter((x) => x !== id) : fav.concat(id);
  localStorage.fbFav = JSON.stringify(fav);
  render();
}
function cards(list) {
  return `<div class="grid">${list.map((o) => `<article><div class="cover" onclick="detail(${o.id})">${pic(o.type)}<span>${types[o.type]}</span></div>${btn(icon("heart"), `heart(${o.id})`, fav.includes(o.id) ? "love on" : "love")}<div class="body"><div class="row"><b>${nameOf(o.owner)} ${db.users[o.owner].verified ? icon("badge-check") : ""}</b></div><p>${esc(o.title)}</p><div class="row"><small>${icon("map-pin")} ${esc(o.city)}</small><strong>${money(o.price)}</strong></div>${btn(o.type === 5 ? "Xem gói thuê" : "Xem hồ sơ", `detail(${o.id})`, "soft wide")}</div></article>`).join("") || empty}</div>`;
}
function home() {
  return `<section class="hero" style="background-image:linear-gradient(90deg,#10140fd9,transparent 78%),url(${[0, 4, 3][slide]}.webp)"><div class="tag">FRAMEBOOK &nbsp; / &nbsp; VIỆT NAM</div><h1>Tìm nhiếp ảnh gia<br><em>cho khoảnh khắc riêng</em></h1><p>Khám phá phong cách bạn yêu thích và đặt lịch cùng người phù hợp.</p><div class="actions">${[0, 1, 2].map((i) => btn("", `slide=${i};render()`, i === slide ? "dot chosen" : "dot")).join("")}</div></section><main class="landing">${search()}${title("Nhiếp ảnh gia nổi bật", go("Xem tất cả " + icon("arrow-up-right"), "find"))}${cards(available().slice(0, 4))}<div class="banner"><div class="tag">DÀNH CHO NHIẾP ẢNH GIA</div><h2>Trùng lịch chụp?</h2><p>Tìm đồng nghiệp nhận thay và theo dõi bàn giao trong cùng một nơi.</p>${go("Khám phá Pass lịch " + icon("arrow-right"), "pass", "soft")}</div></main>`;
}
function available() {
  return db.offers.filter(
    (o) =>
      !o.hidden &&
      o.type !== 5 &&
      (!filter.type || +filter.type === o.type) &&
      (!filter.city || filter.city === o.city) &&
      (!filter.price || o.price <= +filter.price) &&
      (!filter.date ||
        Array.from({ length: 15 }, (_, i) => i + 6).some(
          (h) =>
            !busy(
              db,
              o.owner,
              filter.date,
              String(h).padStart(2, "0") + ":00",
              String(h + 1).padStart(2, "0") + ":00",
            ),
        )),
  );
}
function detail(id) {
  let o = db.offers.find((x) => x.id === id),
    person = db.users[o.owner];
  modal(
    pic(o.type) +
      title(esc(o.title)) +
      "<b>" +
      esc(person.name) +
      " · " +
      esc(o.city) +
      "</b><p>" +
      esc(person.bio || o.info) +
      "</p>" +
      (person.bio ? "<p>" + esc(o.info) + "</p>" : "") +
      "<h3>" +
      money(o.price) +
      " / " +
      (o.type === 5 ? "lượt thuê" : "buổi") +
      "</h3>" +
      db.posts
        .filter((p) => p.pro === o.owner)
        .map((p) => "<p>" + esc(p.name) + " • " + esc(p.info) + "</p>")
        .join("") +
      (u?.id === o.owner
        ? go("Quản lý dịch vụ", "offers", "dark")
        : u
          ? form(
              "book",
              hours() + field("Địa điểm cụ thể và yêu cầu", "note"),
              "Gửi yêu cầu",
              id,
              "jobs",
            ) + btn("Nhắn tin", `chat(${o.owner})`)
          : btn("Đăng nhập để đặt lịch", "login()", "dark")),
  );
}

const pro = () => u && [1, 2, 3].includes(u.role),
  admin = () => u?.role === 4,
  links = () =>
    [
      ["desk", "layout-dashboard", "Tổng quan"],
      ["jobs", "calendar-days", "Lịch làm việc"],
      ...(pro()
        ? [
            ["cash", "wallet", "Sổ thu chi"],
            ["due", "receipt", "Công nợ"],
          ]
        : []),
      ["pass", "repeat-2", "Pass lịch"],
      ...(pro()
        ? [
            ["offers", "camera", "Gói dịch vụ"],

            ["tasks", "list-checks", "Công việc"],
            ["crm", "users", "Khách hàng"],
          ]
        : []),
      ["chat", "messages-square", "Tin nhắn"],
      ["post", "newspaper", "Cộng đồng"],
      ...(admin()
        ? [
            ["admin", "shield", "Tài khoản"],
            ["offers", "store", "Kiểm duyệt"],
            ["log", "history", "Nhật ký"],
          ]
        : []),
    ]
      .map(([k, i, l]) => go(icon(i) + l, k, k === page ? "active" : "plain"))
      .join("") +
    (u
      ? btn(icon("log-out") + "Đăng xuất", "api({a:'logout'},'home')", "plain")
      : btn("Đăng nhập", "login()"));
const action = (l, a, id, c = "soft") =>
    btn(l, `api({a:'${a}',id:${id},to:${id}})`, c),
  states = [
    "Chờ xác nhận",
    "Đã nhận lịch",
    "Đang thực hiện",
    "Hậu kỳ / Chờ trả",
    "Hoàn thành",
  ],
  panel = (s) => '<div class="panel">' + s + "</div>",
  stat = (s, v) => panel("<small>" + s + "</small><h3>" + v + "</h3>"),
  mine = () =>
    db.jobs
      .filter((j) => j.id && [j.client, j.owner].includes(u.id))
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
  job = (id) => db.jobs.find((j) => j.id === id),
  dialogForm = (l, a, id, fields) => modal(title(l) + form(a, fields, l, id));
function quote(id) {
  let j = job(id);
  modal(
    "<h2>FrameBook</h2><h3>Phiếu xác nhận #" +
      id +
      "</h3>" +
      esc(j.title) +
      "<p>Khách hàng • " +
      customer(j) +
      "</p><p>Phụ trách • " +
      nameOf(j.owner) +
      "</p>" +
      fmt(j.date) +
      " • " +
      j.start +
      " – " +
      j.end +
      "<p>" +
      esc(j.note) +
      "</p>" +
      title(money(j.price)) +
      "<p>Đã thu " +
      money(j.paid) +
      "</p><p>Còn lại " +
      money(j.price - j.paid) +
      "</p>" +
      btn("In / Lưu PDF", "window.print()", "dark"),
  );
}
function jobs(list) {
  return (
    list
      .map((j) => {
        let id = j.id,
          own = j.owner === u.id,
          client = j.client === u.id,
          open = own || client || admin(),
          r = j.status,
          buttons = "";
        if (j.pass) {
          if (!open)
            buttons +=
              j.candidate == null
                ? action("Ứng tuyển", "take", id, "dark")
                : j.candidate === u.id
                  ? "Đã ứng tuyển"
                  : "Đang xét duyệt";
          if (own && j.candidate != null && !j.ready)
            buttons += action(
              "Duyệt " + nameOf(j.candidate),
              "approve",
              id,
              "dark",
            );
          if (j.ready && client)
            buttons += action(
              "Đồng ý chuyển cho " + nameOf(j.candidate),
              "transfer",
              id,
              "dark",
            );
          if (own || client)
            buttons += action("Dừng chuyển lịch", "reject", id);
        } else if (own && r >= 0 && r < 4 && j.offer) {
          buttons += action(
            ["Xác nhận", "Bắt đầu", "Chờ bàn giao", "Hoàn thành"][r],
            "next",
            id,
            "dark",
          );
          if (
            !j.manual &&
            r === 1 &&
            db.offers.find((o) => o.id === j.offer)?.type !== 5
          )
            buttons += btn(
              "Pass lịch",
              `dialogForm('Pass lịch','pass',${id},amount())`,
            );
          if (r >= 1)
            buttons +=
              btn("Ghi thu chi", `cashForm(${id})`) +
              btn(
                "Gửi album",
                `dialogForm('Gửi album','album',${id},field('Link chia sẻ HTTPS','info','url'))`,
              );
        }
        if (own && r === 1 && (j.manual || !j.offer))
          buttons += btn("Sửa lịch", "manual(" + id + ")");
        if (own && r === 4 && j.offer)
          buttons += btn("Ghi thu chi", "cashForm(" + id + ")");
        if (open && r >= 0 && r < 2)
          buttons += btn(
            "Hủy lịch",
            `if(confirm('Hủy lịch này?'))api({a:'cancel',id:${id}})`,
          );
        if (open && j.offer) buttons += btn("Phiếu PDF", `quote(${id})`);
        if ((client || own) && j.offer && !j.manual)
          buttons += btn("Nhắn tin", `chat(${own ? j.client : j.owner})`);
        if (client && !j.manual && r === 4 && !j.rating)
          buttons += btn(
            "Đánh giá",
            `dialogForm('Đánh giá','review',${id},sel('Sao','rating',[5,4,3,2,1].map(x=>[x,x]))+info('Nhận xét'))`,
          );
        return panel(
          `<div class="row"><b>#${id} · ${esc(j.title)}</b><mark>${j.pass ? (j.ready ? "Chờ khách đồng ý" : "Đang pass") : states[r] || "Đã hủy"}</mark></div><p>${fmt(j.date)} &nbsp; ${j.start} – ${j.end} · ${esc(j.city)} · ${nameOf(j.owner)}</p>${open ? "<p>" + customer(j) + " · " + esc(j.note) + "</p>" : ""}<strong>${j.pass ? "Giá nhận " + money(j.pass) : j.offer ? money(j.price) + " · Đã thu " + money(j.paid) + (r >= 1 ? " · Còn " + money(j.price - j.paid) : "") : ""}</strong>${j.fee ? " • Thù lao bàn giao " + money(j.fee) : ""}${j.link ? '<p><a rel="noreferrer" target="_blank" href="' + esc(j.link) + '">Mở album ↗</a></p>' : ""}<div class="actions">${buttons}</div>`,
        );
      })
      .join("") || empty
  );
}
function chat(to) {
  modal(
    title(nameOf(to)) +
      db.msgs
        .filter((m) => m.to === to || m.owner === to)
        .map((m) => panel("<b>" + nameOf(m.owner) + "</b> · " + esc(m.info)))
        .join("") +
      `<form onsubmit="event.preventDefault();api({a:'msg',to:${to},info:this.info.value}).then(()=>chat(${to}))">${field("Tin nhắn", "info")}<button>Gửi</button></form>`,
  );
  pop.scrollTop = pop.scrollHeight;
}
function offer() {
  modal(
    title("Đăng dịch vụ") +
      form(
        "offer",
        sel("Danh mục", "type", u.role === 3 ? [[5, types[5]]] : types) +
          field("Tên gói", "title") +
          field("Khu vực", "city") +
          amount() +
          info("Nội dung gói"),
        "Đăng gói",
      ),
  );
}
function content() {
  if (page === "find")
    return (
      title("Tìm nhiếp ảnh gia") +
      search() +
      (filter.date
        ? "<p>Còn ít nhất một khung giờ tròn từ 06:00 đến 21:00. Hệ thống kiểm tra giờ bạn chọn khi gửi.</p>"
        : "") +
      cards(available())
    );
  if (page === "rent")
    return (
      title("Cho thuê thiết bị & sự kiện") +
      cards(db.offers.filter((o) => o.type === 5 && !o.hidden))
    );
  if (page === "fav")
    return (
      title("Đã yêu thích") +
      cards(db.offers.filter((o) => fav.includes(o.id) && !o.hidden))
    );
  if (page === "post")
    return (
      title(
        "Cộng đồng",
        btn(
          "+ Viết bài",
          u
            ? `dialogForm('Đăng bài','post',0,field('Chủ đề','name')+info('Nội dung'))`
            : "login()",
          "dark",
        ),
      ) +
      (db.posts
        .map((p, i) =>
          panel(
            title(esc(p.name), admin() ? action("Gỡ", "remove", i) : "") +
              nameOf(p.owner) +
              "<p>" +
              esc(p.info) +
              "</p>",
          ),
        )
        .join("") || empty)
    );
  if (!u)
    return (
      title("Không gian làm việc") +
      btn("Đăng nhập để tiếp tục", "login()", "dark")
    );
  if (pro() && page === "desk") return overview();
  if (pro() && page === "jobs") return planner();
  if (pro() && page === "due") return debts();
  let list = admin() ? db.jobs : mine(),
    up = list.filter((j) => j.status >= 0 && j.status < 4);
  switch (page) {
    case "pass":
      return (
        title("Pass lịch", go("Lịch của tôi", "jobs", "dark")) +
        panel(
          "Để chuyển lịch, chọn Pass lịch trên một buổi chụp đã xác nhận. Khách hàng duyệt người thay trước khi bàn giao.",
        ) +
        jobs(db.jobs.filter((j) => j.pass))
      );
    case "jobs":
      return (
        title(
          "Lịch hẹn",
          pro()
            ? btn(
                "+ Chặn giờ",
                `dialogForm('Chặn giờ','block',0,hours()+field('Ghi chú','note'))`,
                "dark",
              )
            : go("Tìm lịch chụp", "find", "dark"),
        ) +
        `<div class="pair"><label>Ngày<input type="date" value="${filter.date || ""}" onchange="filter.date=this.value;render()"></label>${sel("Trạng thái", "status", [["", "Tất cả"], ...states.map((s, i) => [i, s]), [-1, "Đã hủy"]], filter.status, true).replace("<select", '<select onchange="filter.status=this.value;render()"')}</div>` +
        cal(list) +
        jobs(
          list.filter(
            (j) =>
              (!filter.date || filter.date === j.date) &&
              (!filter.status || +filter.status === j.status),
          ),
        )
      );
    case "offers":
      return (
        title("Gói dịch vụ", pro() ? btn("+ Tạo gói", "offer()", "dark") : "") +
        db.offers
          .filter((o) => admin() || o.owner === u.id)
          .map((o) =>
            panel(
              title(
                esc(o.title),
                action(o.hidden ? "Hiện lại" : "Ẩn gói", "hide", o.id),
              ) +
                nameOf(o.owner) +
                " · " +
                money(o.price),
            ),
          )
          .join("")
      );
    case "cash":
      return ledger();
    case "tasks":
      return (
        title(
          "Công việc",
          btn(
            "+ Thêm việc",
            `dialogForm('Thêm việc','task',0,field('Nội dung','name')+dateField())`,
            "dark",
          ),
        ) +
        (db.tasks
          .map((t, i) =>
            panel(
              title(
                esc(t.name),
                action(t.done ? "Đã xong" : "Hoàn tất", "done", i),
              ) + fmt(t.date),
            ),
          )
          .join("") || empty)
      );
    case "crm":
      return (
        title("Khách hàng") +
        list
          .filter((j) => j.manual)
          .map((j) =>
            panel(customer(j) + " · " + fmt(j.date) + " · " + esc(j.title)),
          )
          .join("") +
        ([
          ...new Set(
            list
              .filter((j) => j.owner === u.id && j.offer && !j.manual)
              .map((j) => j.client),
          ),
        ]
          .map((id) =>
            panel(
              title(nameOf(id), btn("Nhắn tin", `chat(${id})`)) +
                list
                  .filter((j) => j.client === id)
                  .map((j) => fmt(j.date) + " · " + esc(j.title))
                  .join("<br>"),
            ),
          )
          .join("") || empty)
      );
    case "chat":
    case "admin":
      return (
        title(page === "admin" ? "Tài khoản" : "Tin nhắn") +
        db.users
          .filter((x) => x.id !== u.id)
          .map((x) => {
            let m = db.msgs
              .filter((m) => [m.owner, m.to].includes(x.id))
              .at(-1);
            return panel(
              `<div class="row"><b>${esc(x.name)} · ${roles[x.role]}</b><div class="actions">${page === "admin" ? action(x.locked ? "Mở khóa" : "Khóa", "locked", x.id) + action(x.verified ? "Bỏ xác minh" : "Xác minh", "verified", x.id) : btn("Trò chuyện", `chat(${x.id})`)}</div></div>${m ? esc(m.info) : ""}`,
            );
          })
          .join("")
      );
    case "log":
      return (
        title("Nhật ký hệ thống") +
        db.log
          .map((l) =>
            panel(
              fmt(l.date) +
                " · " +
                nameOf(l.owner) +
                " · " +
                esc(l.a) +
                " " +
                esc(l.ref),
            ),
          )
          .join("")
      );
    default:
      return (
        '<div class="tag">' +
        roles[u.role] +
        "</div>" +
        title(
          "Xin chào, " + esc(u.name),
          btn(icon("refresh-cw"), "api({a:'read'})"),
        ) +
        `<div class="stats">${stat("Chờ xác nhận", list.filter((j) => j.status === 0).length) + stat("Đang thực hiện", up.filter((j) => j.status > 0).length) + stat(admin() ? "Tài khoản" : "Hoàn thành", admin() ? db.users.length : list.filter((j) => j.status === 4).length)}</div><div class="actions">${go("Đặt lịch", "find", "dark") + go("Pass lịch", "pass") + go("Thuê thiết bị", "rent") + btn("Sửa giới thiệu", `dialogForm('Cập nhật','bio',0,info('Giới thiệu bản thân'))`) + btn("Đổi vai trò mẫu", "login()")}</div>` +
        title("Lịch cần theo dõi", go("Tất cả →", "jobs")) +
        jobs(up.slice(0, 5))
      );
  }
}
function render() {
  let workspace = u && !["home", "find", "rent", "fav"].includes(page);
  $("#app").innerHTML =
    header() +
    (page === "home"
      ? home()
      : workspace
        ? `<div class="workspace"><aside>${links()}</aside><main>${content()}</main></div>`
        : "<main>" + content() + "</main>") +
    `<footer>${brand()} <small>${demo ? "Bản xem thử • Dữ liệu đặt lại khi tải lại trang" : "FrameBook Studio • Môi trường thử nghiệm"}</small></footer>`;
  icons();
}
var shift = 0;
function cal(list) {
  let dt = new Date(day().slice(0, 7) + "-01T00:00:00Z");
  dt.setUTCMonth(dt.getUTCMonth() + (shift || 0));
  let period = dt.toISOString().slice(0, 7),
    skip = (dt.getUTCDay() + 6) % 7,
    n = new Date(
      Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0),
    ).getUTCDate();
  return panel(
    `<div class="row">${btn(icon("chevron-left"), "shift--;filter.date='';render()")}<b>Tháng ${period.split("-").reverse().join(" / ")}</b>${btn(icon("chevron-right"), "shift++;filter.date='';render()")}</div><div class="calendar">${["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((x) => "<span>" + x + "</span>").join("")}${"<span></span>".repeat(skip)}${Array.from(
      { length: n },
      (_, i) => {
        let d = period + "-" + String(i + 1).padStart(2, "0"),
          count = list.filter((j) => j.date === d && j.status >= 0).length;
        return btn(
          i + 1 + (count ? "<small>" + count + " lịch</small>" : ""),
          `if(page==='desk')page='jobs';filter.date=filter.date==='${d}'?'':'${d}';render()`,
          filter.date === d
            ? "dark"
            : count
              ? "soft"
              : d === day()
                ? "active"
                : "plain",
        );
      },
    ).join("")}</div>`,
  );
}
function chart() {
  let days = Array.from({ length: 6 }, (_, i) => {
    let d = new Date(month + "-01");
    d.setUTCMonth(d.getUTCMonth() - 5 + i);
    let key = d.toISOString().slice(0, 7),
      nums = db.cash.filter((c) => c.date.startsWith(key)).map((c) => c.price);
    return [
      key,
      nums.reduce((a, x) => a + Math.max(x, 0), 0),
      nums.reduce((a, x) => a - Math.min(x, 0), 0),
    ];
  });
  let max = Math.max(1, ...days.flatMap((x) => x.slice(1)));
  return panel(
    '<b>Thu và chi trong 6 tháng</b><p>Xanh • Thu &nbsp; / &nbsp; Nâu • Chi</p><div class="bars">' +
      days
        .map(
          ([m, a, b]) =>
            `<div><div title="${money(a)} / ${money(b)}"><i style="height:${(a / max) * 90 + 2}px"></i><i style="height:${(b / max) * 90 + 2}px"></i></div>${m.slice(5)}/${m.slice(2, 4)}</div>`,
        )
        .join("") +
      "</div>",
  );
}

let financeFilter = {};
const customer = (j) => (j.manual ? esc(j.customer) : nameOf(j.client));
const monthDistance = (d) =>
  12 * (+d.slice(0, 4) - +day().slice(0, 4)) +
  (+d.slice(5, 7) - +day().slice(5, 7));
function period() {
  let d = new Date(day().slice(0, 7) + "-01");
  d.setUTCMonth(d.getUTCMonth() + shift);
  return d.toISOString().slice(0, 7);
}
const ownJobs = () => mine().filter((j) => j.owner === u.id && j.offer);
const outstanding = () =>
  ownJobs().filter((j) => j.status >= 1 && j.price > j.paid);
const balance = () => outstanding().reduce((a, j) => a + j.price - j.paid, 0);
const sum = (arr) => arr.reduce((a, c) => a + c.price, 0);
const monthRows = () =>
  db.cash
    .filter((c) => c.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));
const toolsBar = () =>
  '<div class="actions">' +
  btn(icon("plus") + " Tạo lịch", "manual()", "dark") +
  btn(icon("arrow-up-right") + " Ghi chi", "cashForm(0,0,'Chi')") +
  btn(icon("arrow-down-left") + " Ghi thu", "cashForm(0)") +
  "</div>";
function manual(id = 0) {
  let j = job(id),
    isBlock = j && !j.offer;
  modal(
    title(j ? "Sửa lịch" : "Tạo lịch trực tiếp") +
      form(
        j ? "move" : "manual",
        (isBlock
          ? ""
          : field("Tên buổi chụp / công việc", "title", "text", j?.title) +
            field("Khách hàng", "customer", "text", j?.customer) +
            field("Địa điểm", "city", "text", j?.city)) +
          field("Ngày", "date", "date", j?.date || filter.date || day()) +
          '<div class="pair">' +
          field("Bắt đầu", "start", "time", j?.start || "08:00") +
          field("Kết thúc", "end", "time", j?.end || "10:00") +
          "</div>" +
          (isBlock
            ? ""
            : field(
                "Giá đã chốt (đồng)",
                "price",
                "number",
                j?.price,
                "min=1",
              ) +
              (j
                ? ""
                : field(
                    "Đã nhận cọc hôm nay (đồng)",
                    "deposit",
                    "number",
                    0,
                    "min=0",
                  ))) +
          `<label>Ghi chú<textarea name="note" maxlength="600">${esc(j?.note)}</textarea></label>`,
        "Lưu lịch",
        id,
      ),
  );
}
function planner() {
  let all = mine(),
    list = all.filter(
      (j) =>
        j.date.startsWith(filter.date || period()) &&
        (!filter.status || j.status === +filter.status) &&
        [j.title, j.customer, db.users[j.client]?.name, j.city]
          .join(" ")
          .toLowerCase()
          .includes((filter.q || "").toLowerCase()),
    );
  return (
    title("Lịch làm việc", btn("+ Tạo lịch", "manual()", "dark")) +
    `<div class="split"><section>${cal(all)}<div class="actions">${btn("Hôm nay", "shift=0;filter={date:day()};render()") + btn("Cả tháng", "filter={};render()") + btn("Chặn giờ", "dialogForm('Chặn giờ','block',0,hours()+field('Lý do','note'))")}</div></section><section><form class="look" onsubmit="event.preventDefault();filter={...filter,...Object.fromEntries(new FormData(this))};render()"><input name="q" placeholder="Tên khách, lịch, nơi chụp" value="${esc(filter.q)}">${sel("", "status", [["", "Trạng thái"], ...states.map((v, i) => [i, v]), [-1, "Đã hủy"]], filter.status, true)}<button>Lọc</button></form><b>${filter.date ? fmt(filter.date) : period().split("-").reverse().join("/")} · ${list.length} lịch</b>${jobs(list)}</section></div>`
  );
}
function metrics() {
  let rows = monthRows(),
    income = sum(rows.filter((x) => x.price > 0)),
    cost = income - sum(rows);
  return (
    '<div class="kpis">' +
    [
      ["arrow-down-left", "Đã thu", income],
      ["arrow-up-right", "Đã chi", cost],
      ["wallet", "Thu trừ chi", income - cost],
      ["receipt", "Còn thu • mọi tháng", balance()],
    ]
      .map(([i, t, n], idx) =>
        go(
          "<small>" + icon(i) + t + "</small><strong>" + money(n) + "</strong>",
          idx === 3 ? "due" : "cash",
          "tile",
        ),
      )
      .join("") +
    "</div>"
  );
}
function budgetForm() {
  modal(
    title("Hạn mức chi") +
      form(
        "budget",
        field("Tháng", "month", "month", month) +
          field(
            "Giới hạn chi tiêu (0 để tắt)",
            "price",
            "number",
            db.budgets[month] || 0,
            "min=0",
          ),
      ),
  );
}
function spending() {
  let limit = db.budgets[month],
    rows = monthRows().filter((c) => c.price < 0),
    cost = -sum(rows),
    cats = new Map();
  for (let c of rows) {
    let key = c.category || "Khác";
    cats.set(key, (cats.get(key) || 0) - c.price);
  }
  return panel(
    `<div class="row"><b>Chi tiêu tháng ${month.slice(5)}</b>${btn(icon("sliders-horizontal") + " Hạn mức", "budgetForm()")}</div>${limit ? `<p class="${cost > limit ? "loss" : ""}">${cost > limit ? "Vượt" : "Còn"} ${money(Math.abs(limit - cost))} / ${money(limit)}</p><progress class="limit" value="${Math.min(limit, cost)}" max="${limit}"></progress>` : "<p>Chưa đặt hạn mức tháng này</p>"}${
      [...cats.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(
          ([cat, n]) =>
            `<div class="line"><span>${esc(cat)}</span><small>${Math.round((n * 100) / cost)}%</small><strong>${money(n)}</strong></div>`,
        )
        .join("") || "Chưa phát sinh khoản chi."
    }`,
  );
}
function overview() {
  let future = mine().filter(
      (j) => j.status >= 0 && j.status < 4 && j.date >= day(),
    ),
    pending = mine().filter(
      (j) => j.status === 0 && j.date.startsWith(day().slice(0, 7)),
    ),
    tasks = db.tasks.filter((t) => !t.done && t.date <= day());
  return `<div class="tag">${fmt(day())} &nbsp; · &nbsp; ${roles[u.role]}</div>${title("Xin chào, " + esc(u.name), toolsBar())}<div class="row">${picker()}${btn(icon("refresh-cw") + " Làm mới", "api({a:'read'})")}</div>${metrics()}<div class="split"><section>${panel(
    `<div class="row"><b>Lịch sắp tới</b>${go("Xem lịch " + icon("arrow-right"), "jobs")}</div>` +
      future
        .slice(0, 5)
        .map((j) =>
          btn(
            `<small>${fmt(j.date).slice(0, 5)}<strong>${j.start}</strong></small><span>${esc(j.title)}<small>${esc(j.city)} · ${j.end}</small></span><mark>${j.pass ? "Pass lịch" : states[j.status]}</mark>`,
            `openDay('${j.date}')`,
            "agenda",
          ),
        )
        .join("") +
      (future.length ? "" : "<p>Bạn chưa có lịch sắp tới.</p>"),
  )}${chart()}</section><section>${spending()}${panel("<b>Cần xử lý</b>" + btn(pending.length + " yêu cầu chờ xác nhận tháng này", "nav('jobs');filter.status='0';render()", "line") + go(tasks.length + " việc đến hạn hoặc quá hạn", "tasks", "line") + go(outstanding().length + " lịch chưa thu đủ", "due", "line"))}</section></div><div class="actions">${btn("Sửa giới thiệu", "dialogForm('Cập nhật','bio',0,info('Giới thiệu bản thân'))") + btn("Đổi vai trò mẫu", "login()")}</div>`;
}
function openDay(d) {
  page = "jobs";
  filter = { date: d };
  shift = monthDistance(d);
  render();
  scrollTo(0, 0);
}
function picker() {
  return `<input aria-label="Tháng báo cáo" class="period" type="month" value="${month}" onchange="if(this.value){month=this.value;financeFilter={};render()}">`;
}
function debts() {
  return (
    title("Công nợ • mọi tháng", btn("Xuất CSV", "debtCSV()")) +
    panel("Còn phải thu" + title(money(balance()))) +
    (outstanding()
      .map((j) =>
        panel(
          `<div class="row"><b>#${j.id} · ${customer(j)}</b><strong>${money(j.price - j.paid)}</strong></div><p>${esc(j.title)} · ${fmt(j.date)}<br>Giá ${money(j.price)} · Đã thu ${money(j.paid)}</p><div class="actions">${btn("Thu phần còn lại", `cashForm(${j.id},0,'Thu',${j.price - j.paid})`, "dark") + btn("Xem lịch", `openDay('${j.date}')`)}</div>`,
        ),
      )
      .join("") || "<p>Đã thu đủ các lịch xác nhận.</p>")
  );
}

const categories = [
  "Đặt cọc",
  "Chụp ảnh",
  "Hậu kỳ",
  "Thiết bị",
  "Di chuyển",
  "Ăn uống",
  "Nhân sự",
  "Studio",
  "Quảng cáo",
  "Cá nhân",
  "Khác",
];
function cashForm(id = 0, uid = 0, kind = "Thu", price = "") {
  let c = db.cash.find((r) => r.uid === uid);
  modal(
    title(uid ? "Sửa giao dịch" : "Ghi giao dịch") +
      form(
        "cash",
        `<input type="hidden" name="uid" value="${uid || ""}">` +
          '<div class="pair">' +
          sel(
            "Loại",
            "out",
            [
              ["Thu", "Thu"],
              ["Chi", "Chi"],
            ],
            c ? (c.price > 0 ? "Thu" : "Chi") : kind,
          ) +
          sel(
            "Danh mục",
            "category",
            categories.map((x) => [x, x]),
            c?.category || "Khác",
          ) +
          "</div>" +
          field(
            "Số tiền (đồng)",
            "price",
            "number",
            c ? Math.abs(c.price) : price,
            "min=1",
          ) +
          field(
            "Nội dung",
            "name",
            "text",
            c?.name || (price ? "Thanh toán lịch #" + id : ""),
          ) +
          field(
            "Ngày giao dịch",
            "date",
            "date",
            c?.date || day(),
            "max=" + day(),
          ) +
          sel(
            "Gắn với lịch",
            "job",
            [
              [0, "Giao dịch riêng"],
              ...ownJobs()
                .filter((j) => j.status >= 1 || j.id === c?.job)
                .map((j) => [
                  j.id,
                  "#" + j.id + " · " + j.title + " · " + fmt(j.date),
                ]),
            ],
            c?.job || id,
          ),
        "Lưu giao dịch",
      ),
  );
}
function filteredCash() {
  let f = financeFilter;
  return monthRows().filter(
    (c) =>
      (!f.cat || f.cat === (c.category || "Khác")) &&
      (!f.kind || Math.sign(c.price) === +f.kind) &&
      (!f.q ||
        [c.name, c.job ? "#" + c.job : "", job(c.job)?.title]
          .join(" ")
          .toLowerCase()
          .includes(f.q.toLowerCase())),
  );
}
function ledger() {
  let rows = filteredCash();
  return (
    title("Sổ thu chi", btn("+ Ghi giao dịch", "cashForm()", "dark")) +
    picker() +
    metrics() +
    '<div class="split">' +
    chart() +
    spending() +
    "</div>" +
    title("Giao dịch", btn("Xuất CSV", "csv()")) +
    `<form class="look" onsubmit="event.preventDefault();financeFilter=Object.fromEntries(new FormData(this));render()"><input name="q" value="${esc(financeFilter.q)}" placeholder="Nội dung, #mã lịch">${
      sel(
        "",
        "kind",
        [
          ["", "Thu và chi"],
          [1, "Thu"],
          [-1, "Chi"],
        ],
        financeFilter.kind,
        true,
      ) +
      sel(
        "",
        "cat",
        [["", "Mọi danh mục"], ...categories.map((x) => [x, x])],
        financeFilter.cat,
        true,
      )
    }<button>Lọc</button>${btn("Đặt lại", "financeFilter={};render()")}</form><p>${rows.length} giao dịch · Chênh lệch sau lọc ${money(sum(rows))}</p>` +
    panel(
      rows
        .map(
          (c) =>
            `<div class="line"><span>${esc(c.name)}<small>${fmt(c.date)} · ${esc(c.category || "Khác")} ${c.job ? " · #" + c.job : ""}</small></span><strong class="${c.price < 0 ? "loss" : "gain"}">${money(c.price)}</strong><div class="actions">${btn("Sửa", `cashForm(0,${c.uid})`) + btn("Hủy", `if(confirm('Hủy giao dịch và cập nhật lại công nợ?'))api({a:'void',uid:${c.uid}})`)}</div></div>`,
        )
        .join("") || "Chưa có giao dịch phù hợp.",
    )
  );
}
function downloadCSV(file, rows) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          rows
            .map((row) =>
              row
                .map((v) =>
                  typeof v === "number"
                    ? v
                    : '"' +
                      String(v)
                        .replace(/^([\s]*[+=@-])/, "'$1")
                        .replaceAll('"', '""') +
                      '"',
                )
                .join(";"),
            )
            .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  a.download = file + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function csv() {
  downloadCSV("FrameBook-" + month, [
    ["Ngày", "Nội dung", "Danh mục", "Số tiền", "Lịch"],
    ...filteredCash().map((c) => [
      c.date,
      c.name,
      c.category || "Khác",
      c.price,
      c.job || "",
    ]),
  ]);
}
function debtCSV() {
  downloadCSV("CongNo", [
    ["Lịch", "Ngày", "Khách", "Giá", "Đã thu", "Còn lại"],
    ...outstanding().map((j) => [
      j.id,
      j.date,
      j.customer || db.users[j.client].name,
      j.price,
      j.paid,
      j.price - j.paid,
    ]),
  ]);
}
api({ a: "read" });
