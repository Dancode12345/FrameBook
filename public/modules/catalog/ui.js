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
  return `<section class="hero-carousel" aria-label="Giới thiệu FrameBook" aria-roledescription="Trình chiếu">
    ${introductions.map(([heading, emphasis, description], i) =>
      `<div class="hero${db.appearance?.banners?.[i] ? " edited-banner" : ""}" aria-hidden="${i !== slide}" style="background-image:linear-gradient(90deg,#10140fe0,transparent 78%),url(${bannerSource(i)})">
        <div class="tag">FRAMEBOOK &nbsp; / &nbsp; DÀNH CHO NHIẾP ẢNH GIA</div>
        <h1>${heading}<br><em>${emphasis}</em></h1>
        <p>${description}</p>
      </div>`).join("")}
    ${u?.isAdmin ? btn(icon("camera")+" Sửa ảnh bìa", "editBanner(slide)", "edit-banner") : ""}
    <div class="actions hero-controls">
      ${introductions.map(([label], i) =>
        `<button type="button" aria-label="${label}" aria-pressed="${i === slide}" class="dot${i === slide ? " chosen" : ""}"></button>`).join("")}
      <button type="button" class="hero-pause" aria-label="Tạm dừng trình chiếu"></button>
    </div>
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

let heroPaused = false;
function mountCarousel(root) {
  const panels = [...root.querySelectorAll(".hero")];
  const dots = root.querySelectorAll(".dot");
  const pause = root.querySelector(".hero-pause");
  const count = panels.length;
  let timer, drag, wheelTimer, wheelX = 0, wheelDone = false;

  function schedule() {
    clearTimeout(timer);
    if (!heroPaused && !drag && !pop.open && !document.hidden)
      timer = setTimeout(() => select(slide + 1), 5000);
  }
  function place(offset = 0, animate = false) {
    panels.forEach((panel, i) => {
      // Three panels occupy the previous, current and next slots.
      const slot = (i - slide + count + 1) % count - 1;
      const wrapping = Math.abs(slot - Number(panel.dataset.slot)) > 1;
      panel.style.transition = animate && !wrapping ? "" : "none";
      panel.style.transform = `translateX(calc(${slot * 100}% + ${offset}px))`;
      panel.style.zIndex = slot === 0 ? "2" : wrapping ? "0" : "1";
      panel.dataset.slot = slot;
    });
  }
  function select(index, animate = true) {
    slide = (index + count) % count;
    place(0, animate);
    panels.forEach((panel, i) => {
      panel.setAttribute("aria-hidden", i !== slide);
      dots[i].classList.toggle("chosen", i === slide);
      dots[i].setAttribute("aria-pressed", i === slide);
    });
    schedule();
  }
  dots.forEach((dot, i) => dot.onclick = () => select(i));
  function showPause() {
    pause.classList.toggle("paused", heroPaused);
    pause.setAttribute("aria-label", heroPaused ? "Tiếp tục trình chiếu" : "Tạm dừng trình chiếu");
  }
  pause.onclick = () => {
    heroPaused = !heroPaused;
    showPause();
    schedule();
  };
  root.onkeydown = e => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      select(slide + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
  root.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest("button")) return;
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, dx:0 };
    root.setPointerCapture(e.pointerId);
    schedule();
  };
  root.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.dx && Math.abs(dx) <= Math.abs(e.clientY - drag.y)) return;
    drag.dx = Math.max(-root.clientWidth, Math.min(root.clientWidth, dx));
    place(drag.dx);
  };
  root.onpointerup = root.onpointercancel = root.onlostpointercapture = e => {
    if (drag?.id !== e.pointerId) return;
    const dx = drag.dx;
    drag = null;
    const commit = e.type === "pointerup" && Math.abs(dx) >= Math.min(60, root.clientWidth * .12);
    select(slide - (commit ? Math.sign(dx) : 0));
  };
  root.onwheel = e => {
    if (e.ctrlKey || drag || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    wheelX += e.deltaX;
    if (!wheelDone && Math.abs(wheelX) >= 45) {
      select(slide + Math.sign(wheelX));
      wheelDone = true;
    }
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { wheelX = 0; wheelDone = false; }, 180);
    schedule();
  };
  const observer = new MutationObserver(schedule);
  observer.observe(pop, {attributes:true, attributeFilter:["open"]});
  document.addEventListener("visibilitychange", schedule);
  showPause();
  select(slide, false);
  return () => {
    clearTimeout(timer);
    clearTimeout(wheelTimer);
    observer.disconnect();
    document.removeEventListener("visibilitychange", schedule);
  };
}
