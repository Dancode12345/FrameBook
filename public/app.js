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
  month = "",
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
    db = result;
    u = db.me;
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
      ["jobs", "calendar-days", "Lịch hẹn"],
      ["pass", "repeat-2", "Pass lịch"],
      ...(pro()
        ? [
            ["offers", "camera", "Gói dịch vụ"],
            ["cash", "wallet", "Thu chi"],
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
  cashForm = (id) =>
    modal(
      title("Ghi giao dịch") +
        form(
          "cash",
          sel("Loại", "out", [
            ["Thu", "Thu"],
            ["Chi", "Chi"],
          ]) +
            sel(
              "Gắn với lịch",
              "job",
              [
                [0, "Giao dịch riêng"],
                ...mine()
                  .filter((j) => j.owner === u.id && j.offer)
                  .map((j) => [j.id, "#" + j.id + " " + j.title]),
              ],
              id,
            ) +
            field("Nội dung", "name") +
            amount() +
            field("Ngày", "date", "date", day()),
        ),
    ),
  dialogForm = (l, a, id, fields) => modal(title(l) + form(a, fields, l, id));
function quote(id) {
  let j = job(id);
  modal(
    "<h2>FrameBook</h2><h3>Phiếu xác nhận #" +
      id +
      "</h3>" +
      esc(j.title) +
      "<p>Khách hàng • " +
      nameOf(j.client) +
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
          if (r === 1 && db.offers.find((o) => o.id === j.offer)?.type !== 5)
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
        if (open && r >= 0 && r < 2)
          buttons += btn(
            "Hủy lịch",
            `if(confirm('Hủy lịch này?'))api({a:'cancel',id:${id}})`,
          );
        if (open && j.offer) buttons += btn("Phiếu PDF", `quote(${id})`);
        if ((client || own) && j.offer)
          buttons += btn("Nhắn tin", `chat(${own ? j.client : j.owner})`);
        if (client && r === 4 && !j.rating)
          buttons += btn(
            "Đánh giá",
            `dialogForm('Đánh giá','review',${id},sel('Sao','rating',[5,4,3,2,1].map(x=>[x,x]))+info('Nhận xét'))`,
          );
        return panel(
          `<div class="row"><b>#${id} · ${esc(j.title)}</b><mark>${j.pass ? (j.ready ? "Chờ khách đồng ý" : "Đang pass") : states[r] || "Đã hủy"}</mark></div><p>${fmt(j.date)} &nbsp; ${j.start} – ${j.end} · ${esc(j.city)} · ${nameOf(j.owner)}</p>${open ? "<p>" + nameOf(j.client) + " · " + esc(j.note) + "</p>" : ""}<strong>${j.pass ? "Giá nhận " + money(j.pass) : j.offer ? money(j.price) + " · Đã thu " + money(j.paid) : ""}</strong>${j.fee ? " • Thù lao bàn giao " + money(j.fee) : ""}${j.link ? '<p><a rel="noreferrer" target="_blank" href="' + esc(j.link) + '">Mở album ↗</a></p>' : ""}<div class="actions">${buttons}</div>`,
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
function ledger() {
  let list = db.cash.filter((c) => c.date.startsWith(month)),
    sum = (arr) => arr.reduce((a, c) => a + c.price, 0),
    inc = sum(list.filter((c) => c.price > 0)),
    cost = inc - sum(list),
    debt = mine().filter(
      (j) => j.status >= 1 && j.owner === u.id && j.price > j.paid,
    );
  return (
    title("Sổ thu chi", btn("+ Giao dịch", "cashForm(0)", "dark")) +
    `<label>Lọc theo tháng<input type="month" value="${month}" onchange="month=this.value;render()"></label><div class="stats">${stat("Tổng thu", money(inc)) + stat("Tổng chi", money(cost)) + stat("Dòng tiền ròng", money(inc - cost))}</div>` +
    panel(
      'Thu <progress value="' +
        inc +
        '" max="' +
        (inc + cost || 1) +
        '"></progress> Chi <progress value="' +
        cost +
        '" max="' +
        (inc + cost || 1) +
        '"></progress>',
    ) +
    chart() +
    title("Giao dịch", btn("Xuất CSV", "csv()")) +
    (list
      .map((c) =>
        panel(
          `<div class="row"><span>${fmt(c.date)} · ${esc(c.name)} ${c.job ? "#" + c.job : ""}</span><strong style="color:${c.price > 0 ? "#247355" : "#a44236"}">${money(c.price)}</strong></div>`,
        ),
      )
      .join("") || empty) +
    title("Còn phải thu • mọi tháng") +
    (debt
      .map((j) =>
        panel(
          "#" + j.id + " " + nameOf(j.client) + " · " + money(j.price - j.paid),
        ),
      )
      .join("") || empty)
  );
}
function csv() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([
      "\ufeffNgày;Nội dung;Số tiền;Mã lịch\r\n" +
        db.cash
          .filter((c) => c.date.startsWith(month))
          .map((c) =>
            [
              c.date,
              "\"'" + c.name.replaceAll('"', '""') + '"',
              c.price,
              c.job || "",
            ].join(";"),
          )
          .join("\r\n"),
    ]),
  );
  a.download = "FrameBook.csv";
  a.click();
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
        ([
          ...new Set(
            list
              .filter((j) => j.owner === u.id && j.offer)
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
    `<div class="row">${btn(icon("chevron-left"), "shift--;render()")}<b>Tháng ${period.split("-").reverse().join(" / ")}</b>${btn(icon("chevron-right"), "shift++;render()")}</div><div class="calendar">${["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((x) => "<span>" + x + "</span>").join("")}${"<span></span>".repeat(skip)}${Array.from(
      { length: n },
      (_, i) => {
        let d = period + "-" + String(i + 1).padStart(2, "0"),
          count = list.filter((j) => j.date === d && j.status >= 0).length;
        return btn(
          i + 1 + (count ? "<small>" + count + " lịch</small>" : ""),
          `filter.date=filter.date==='${d}'?'':'${d}';render()`,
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
    let d = new Date(day().slice(0, 7) + "-01");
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

api({ a: "read" });
