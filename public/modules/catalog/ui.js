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
  return `<section class="hero" style="background-image:linear-gradient(90deg,#10140fd9,transparent 78%),url(${[0, 4, 3][slide]}.webp)"><div class="tag">FRAMEBOOK &nbsp; / &nbsp; VIỆT NAM</div><h1>Tìm Photographer<br><em>cho khoảnh khắc riêng</em></h1><p>Khám phá phong cách bạn yêu thích và đặt lịch cùng người phù hợp.</p><div class="actions">${[0, 1, 2].map((i) => btn("", `slide=${i};render()`, i === slide ? "dot chosen" : "dot")).join("")}</div></section><main class="landing">${search()}${title("Photographer nổi bật", go("Xem tất cả " + icon("arrow-up-right"), "find"))}${cards(available().slice(0, 4))}<div class="banner"><div class="tag">DÀNH CHO Photographer</div><h2>Trùng lịch chụp?</h2><p>Tìm đồng nghiệp nhận thay và theo dõi bàn giao trong cùng một nơi.</p>${go("Khám phá Pass lịch " + icon("arrow-right"), "pass", "soft")}</div></main>`;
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
      db.reviews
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
