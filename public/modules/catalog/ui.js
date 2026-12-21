function search() {
  return `<form class="search" onsubmit="event.preventDefault();filter=Object.fromEntries(new FormData(this));page='find';render();scrollTo(0,0)">
<div>${icon("camera") + sel("Dịch vụ", "type", [["", "Tất cả dịch vụ"], ...photoServices], filter.type, true)}</div>
<div>${icon("map-pin") + sel("Địa điểm", "city", [["", "Mọi khu vực"], ...provinceOptions], filter.city, true)}</div>
<div>${
    icon("wallet") +
    sel(
      "Ngân sách",
      "price",
      [["", "Mọi mức giá"], ...budgets],
      filter.price,
      true,
    )
  }</div><button>${icon("search")} Tìm kiếm</button></form>`;
}
function heart(id) {
  const offer = db.offers.find(o => o.id === id);
  if (!offer) return;
  if (u && !offer.sample) return api({a: "likeOffer", id, liked: !offer.liked});
  fav = fav.includes(id) ? fav.filter(x => x !== id) : fav.concat(id);
  localStorage.fbFav = JSON.stringify(fav);
  render();
  if (!u && !offer.sample) notify("Đã cập nhật trên thiết bị. Đăng nhập để bình chọn.");
}
function photoName(o) {
  const owner = db.users[o.owner];
  const nickname = owner.nickname?.trim();
  // Correct the legacy public spelling only. Preserve all other photographer branding.
  if (nickname === "NG.KHVNH") return "Ng.Khvnh";
  return esc(nickname || (o.sample ? owner.name : "Photo #" + (o.owner + 1)));
}
function cards(list) {
  return `<div class="grid">${list.map(o => {
    const liked = o.liked || ((!u || o.sample) && fav.includes(o.id));
    const count = o.sample ? "" : (o.likes || 0).toLocaleString("vi-VN");
    const credit = `${photoName(o)} ${!o.sample && db.users[o.owner].verified ? icon("badge-check") : ""}`;
    const title = esc(o.type === 5 ? o.title : o.title.toLocaleUpperCase("vi-VN"));
    return `<article>
      <div class="cover" onclick="detail(${o.id})">${pic(o.type,o)}<span>${types[o.type]}${o.sample ? " · Mẫu" : ""}</span></div>
      <button class="love${liked ? " on" : ""}" onclick="heart(${o.id})" aria-pressed="${!!liked}" aria-label="${liked ? "Bỏ thích" : "Thích"} ${esc(o.title)}">${icon("heart")}${count}</button>
      <div class="body"><div class="row"><b>${o.type === 5 ? credit : title}</b></div>
      <p>${o.type === 5 ? title : credit}</p><div class="row"><small>${icon("map-pin")} ${esc(o.city)}</small><strong>${money(o.price)}</strong></div>
      ${btn(o.type === 5 ? "Xem gói thuê" : "Xem hồ sơ", `detail(${o.id})`, "soft wide")}</div></article>`;
  }).join("") || empty}</div>`;
}
function topOffers(offers) {
  return offers.filter(o => !o.sample && !o.hidden && o.type !== 5)
    .sort((a,b) => (b.likes || 0) - (a.likes || 0) || b.id - a.id)
    .slice(0,20);
}
const introductions = [
  [
    "Từ lịch hẹn",
    "đến ngày giao ảnh",
    "FrameBook giúp nhiếp ảnh gia sắp xếp lịch chụp, theo dõi tiến độ từng bộ ảnh và quản lý thu chi trong cùng một ứng dụng.",
  ],
  [
    "Lịch chụp",
    "trong tầm tay",
    "Xem lịch cá nhân theo tháng, đánh dấu giờ bận và tìm người nhận thay khi hai buổi chụp trùng giờ.",
  ],
  [
    "Thu chi",
    "theo từng buổi chụp",
    "Ghi lại tiền cọc, tiền khách thanh toán và chi phí thuê thiết bị. Cuối tháng, bạn có thể xem tổng thu chi và xuất sổ giao dịch.",
  ],
];
function home() {
  const [heading, emphasis, description] = introductions[slide];
  return `<section class="hero${db.appearance?.banners?.[slide] ? " edited-banner" : ""}" style="background-image:linear-gradient(90deg,#10140fe0,transparent 78%),url(${bannerSource(slide)})">
    ${u?.isAdmin ? btn(icon("camera")+" Sửa ảnh bìa", "editBanner("+slide+")", "edit-banner") : ""}
    <div class="tag">FRAMEBOOK &nbsp; / &nbsp; DÀNH CHO NHIẾP ẢNH GIA</div>
    <h1>${heading}<br><em>${emphasis}</em></h1>
    <p>${description}</p>
    <div class="actions">${introductions
      .map(
        ([label], i) =>
          `<button type="button" aria-label="${label}" aria-pressed="${i === slide}" class="dot${i === slide ? " chosen" : ""}" onclick="slide=${i};render()"></button>`,
      )
      .join("")}</div>
  </section>
  <main class="landing">
    ${cards(topOffers(db.offers))}
    <div class="all-offers">${go("Xem tất cả gói dịch vụ " + icon("arrow-up-right"), "find")}</div>
  </main>`;
}
function available() {
  return db.offers.filter((o) => matchesPhoto(o, filter));
}
function detail(id) {
  let o = db.offers.find((x) => x.id === id),
    person = db.users[o.owner];
  modal(
    pic(o.type, o) +
      title(esc(o.title)) +
      "<b>" +
      (person.avatar ? '<img class="mini-face" alt="" src="'+esc(person.avatar)+'">' : "") +
      photoName(o) +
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
        .map((p) => "<p>" + esc(String(p.name || "Đánh giá").replace(/^Đánh giá • .* • ([1-5] ★)$/, "Đánh giá • $1")) + " • " + esc(p.info) + "</p>")
        .join("") +
      (o.sample
        ? "<p>Gói mẫu để tham khảo. Gói này không nhận đặt lịch hoặc tin nhắn.</p>"
        : u?.id === o.owner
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
