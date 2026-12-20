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
    if (fresh && u) page = "desk";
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
const brand = () => go(icon("aperture") + "FrameBook", "home", "brand");
function header() {
  return `<header>${brand()}<nav>${[
    ["Trang chủ", "home"],
    ["Photographer", "find"],
    ["Pass lịch", "pass"],
    ["Cho thuê", "rent"],
  ]
    .map(([l, k]) => go(l, k, k === page ? "active" : "plain"))
    .join(
      "",
    )}</nav><div class="actions">${go(icon("heart"), "fav", "plain")}${u ? go(icon("layout-dashboard") + " Không gian làm việc", "desk", "dark") : btn("Đăng nhập", "login()", "plain") + btn("Đăng ký", "login(true)", "dark")}${btn(icon("menu"), "menu()", "mobile")}</div></header>`;
}
function menu() {
  modal(
    `<h2>FrameBook</h2><div class="stack">${go("Trang chủ", "home") + go("Photographer", "find") + go("Cho thuê", "rent") + go("Yêu thích", "fav") + links()}</div>`,
  );
}
const links = () =>
  [
    ["desk", "layout-dashboard", "Tổng quan"],
    ["jobs", "calendar-days", "Lịch làm việc"],
    ["cash", "wallet", "Sổ thu chi"],
    ["pass", "repeat-2", "Pass lịch"],
    ["offers", "camera", "Gói dịch vụ"],

    ["tasks", "list-checks", "Công việc"],
    ["crm", "users", "Khách hàng"],
    ["chat", "messages-square", "Tin nhắn"],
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
  mine = () =>
    db.jobs
      .filter((j) => j.id && [j.client, j.owner].includes(u.id))
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
  job = (id) => db.jobs.find((j) => j.id === id),
  dialogForm = (l, a, id, fields) => modal(title(l) + form(a, fields, l, id));
function content() {
  if (page === "find")
    return (
      title("Tìm Photographer") +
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
  if (!u)
    return (
      title("Không gian làm việc") +
      btn("Đăng nhập để tiếp tục", "login()", "dark")
    );
  const pages = {
    desk: overview,
    jobs: planner,
    cash: ledger,
    pass: passPage,
    offers: servicesPage,
    tasks: tasksPage,
    crm: customersPage,
    chat: messagesPage,
  };
  return (pages[page] || overview)();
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
