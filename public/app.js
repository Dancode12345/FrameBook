const $ = (s) => document.querySelector(s),
  pop = $("#pop"),
  demo = typeof offlineRules !== "undefined",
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
  pic = (type, offer) => {
    let src = offer.cover;
    if (!src && offer.id <= 7 && offer.owner < 8)
      src = typeof sampleImages === "undefined" ? `sample-${offer.id}.webp` : sampleImages[offer.id - 1];
    if (!src) return `<div class="no-cover">${icon("camera")}<span>${esc(offer.title)}</span></div>`;
    return `<img loading="lazy" src="${esc(src)}" alt="${esc(offer.title)}">`;
  };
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
  mailEpoch++;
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
    mailEpoch++;
    const issued = result.issued;
    delete result.issued;
    db = result;
    u = db.me;
    if (p.a === "task") { shift=monthDistance(p.date); filter={date:p.date}; }
    if (p.a === "manual" || p.a === "move") {
      filter = { date: p.date };
      page = "jobs";
      shift = monthDistance(p.date);
    }
    if (["settle", "cancel", "next"].includes(p.a) && page === "jobs")
      filter.group = scheduleTab(job(+p.id));
    if (p.a === "budget" || p.a === "goal") month = p.month;
    if (p.a === "cash") {
      month = p.date.slice(0, 7);
      financeFilter = {};
    }
    pop.close();
    if (after) nav(after);
    else render();
    if (issued) showIssued(issued);
    else if (p.a !== "read" && p.a !== "likeOffer") notify("Đã cập nhật thành công");
    return true;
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
  if (pop.querySelector(".image-editor")) mountEditor(pop);
  pop.scrollTop = 0;
  icons();
}
const digitsOf = (value) => String(value).replace(/[^0-9]/g, "");
function groupDong(value) {
  const digits = digitsOf(value);
  return digits
    ? digits.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".")
    : "";
}
function formatDong(input) {
  const before = input.selectionStart;
  const count = digitsOf(input.value.slice(0, before)).length;
  input.value = groupDong(input.value);
  let pos = 0,
    seen = 0;
  while (pos < input.value.length && seen < count)
    if (input.value[pos++] !== ".") seen++;
  input.setSelectionRange(pos, pos);
  const n = +digitsOf(input.value);
  input.setCustomValidity(
    n < +input.min || n > +input.max
      ? "Số tiền từ " + money(+input.min) + " đến " + money(+input.max)
      : "",
  );
}
function valuesOf(form) {
  const values = Object.fromEntries(new FormData(form));
  for (const input of form.querySelectorAll("[data-dong]"))
    values[input.name] = digitsOf(input.value);
  return values;
}
const field = (label, k, type = "text", value = "", attr = "") =>
    type === "number" && ["price", "deposit"].includes(k)
      ? `<label>${label}<input data-dong type="text" inputmode="numeric" name="${k}" value="${groupDong(value)}" required min="${attr.includes("min=0") ? 0 : 1}" max="${attr.match(/max=(\d+)/)?.[1] || 1e11}" oninput="formatDong(this)"></label>`
      : `<label>${label}<input name="${k}" type="${type}" value="${esc(value)}" required ${attr}></label>`,
  sel = (label, k, list, val = "", opt = false) =>
    `<label>${label}<select name="${k}" ${opt ? "" : "required"}>${list
      .map((item, i) => {
        let [v, n] = Array.isArray(item) ? item : [i, item];
        return `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(n)}</option>`;
      })
      .join("")}</select></label>`,
  form = (a, fields, label = "Lưu thay đổi", id = "", after = "") =>
    `<form onsubmit="event.preventDefault();api({a:'${a}',id:'${id}',...valuesOf(this)},'${after}')">${fields}<button>${label}</button></form>`,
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
const brand = () => go(icon("aperture") + "FrameBook", "home", "brand");
function publicLinks() {
  return [
    ["Trang chủ", "home"],
    ["Tìm Photo", "find"],
    ["Tìm thiết bị", "rent"],
  ]
    .map(([label, key]) => go(label, key, key === page ? "active" : "plain"))
    .join("");
}
function header() {
  return `<header>${brand()}<nav>${publicLinks()}</nav><div class="actions">${go(icon("heart"), "fav", "plain")}${u ? go(icon("layout-dashboard") + " Không gian làm việc", "desk", "dark") : btn("Đăng nhập", "login()", "plain") + btn("Đăng ký", "login(true)", "dark")}${btn(icon("menu"), "menu()", "mobile")}</div></header>`;
}
function menu() {
  const workspace = u
    ? `<h3>Không gian làm việc</h3>${links()}`
    : btn("Đăng nhập", "login()");
  modal(
    `<h2>FrameBook</h2><div class="stack">${publicLinks()}${go("Yêu thích", "fav")}${workspace}</div>`,
  );
}
const links = () =>
  [
    ["desk", "layout-dashboard", "Tổng quan"],
    ...(u?.isAdmin ? [["admin","users-round","Quản lý tài khoản"], ["appearance","camera","Giao diện"]] : []),
    ["tasks", "list-checks", "Công việc"],
    ["jobs", "calendar-days", "Lịch cá nhân"],
    ["pass", "repeat-2", "Pass lịch"],
    ["offers", "camera", "Gói dịch vụ"],
    ["crm", "history", "Lịch sử"],
    ["mail","bell","Thông báo" + (db.mail.some(m=>!m.read) ? " ("+db.mail.filter(m=>!m.read).length+")" : "")],
    ["chat", "messages-square", "Tin nhắn"],
    ["cash", "wallet", "Chi tiêu"],
  ]
    .map(([k, i, l]) => go(icon(i) + l, k, k === page ? "active" : "plain"))
    .join("") + btn(icon("log-out") + "Đăng xuất", "confirmLogout()", "plain");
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
  mine = () =>
    db.jobs
      .filter((j) => j.id && [j.client, j.owner].includes(u.id))
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
  job = (id) => db.jobs.find((j) => j.id === id),
  dialogForm = (l, a, id, fields) => modal(title(l) + form(a, fields, l, id));
function content() {
  if (page === "find")
    return title("Tìm Photo") + search() + cards(available());
  if (page === "rent")
    return (
      title("Tìm thiết bị") +
      cards(db.offers.filter((o) => o.type === 5 && !o.hidden))
    );
  if (page === "fav")
    return (
      title("Đã yêu thích") +
      cards(db.offers.filter((o) => (o.liked || ((!u || o.sample) && fav.includes(o.id))) && !o.hidden))
    );
  if (!u)
    return (
      title("Không gian làm việc") +
      btn("Đăng nhập để tiếp tục", "login()", "dark")
    );
  const pages = {
    desk: overview,
    ...(u?.isAdmin ? {admin:accountsPage, appearance:appearancePage} : {}),
    jobs: planner,
    cash: ledger,
    pass: passPage,
    mail: mailbox,
    offers: servicesPage,
    tasks: tasksPage,
    crm: customersPage,
    chat: messagesPage,
  };
  return (pages[page] || overview)();
}
let disposeCarousel;
function render() {
  disposeCarousel?.();
  disposeCarousel = null;
  applyTheme(db.appearance?.theme);
  if (u?.mustChange) {
    $("#app").innerHTML = '<main class="password-gate">'+panel(title("Đổi mật khẩu lần đầu")+
      "<p>Nhập mật khẩu tạm và chọn mật khẩu riêng để tiếp tục.</p>"+passwordFields()+
      btn("Đăng xuất","api({a:\'logout\'},\'home\')","plain"))+"</main>";
    return;
  }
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
  const carousel = $(".hero-carousel");
  if (carousel) disposeCarousel = mountCarousel(carousel);
}
