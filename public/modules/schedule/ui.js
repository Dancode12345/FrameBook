function depositLine(j) {
  if (!j.depositDue) return "";
  return `<p class="deposit-line">Cọc đã hẹn${j.depositRate ? " (" + j.depositRate + "%)" : ""} · ${money(j.depositDue)}</p>`;
}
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
      depositLine(j) +
      "<p>Đã thu " +
      money(j.paid) +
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
          open = own || client,
          r = j.status,
          buttons = "";
        if (j.pass) {
          buttons = passActions(j, own, client);
        } else if (own && r >= 0 && r < 4 && j.offer) {
          buttons += action(
            ["Xác nhận", "Bắt đầu", "Chờ bàn giao", "Hoàn thành"][r],
            "next",
            id,
            "dark",
          );
          buttons += passButton(j);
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
          `<div class="row"><b>#${id} · ${esc(j.title)}</b><mark>${j.pass ? (j.ready ? "Chờ khách đồng ý" : "Đang pass") : states[r] || "Đã hủy"}</mark></div><p>${fmt(j.date)} &nbsp; ${j.start} – ${j.end}${j.city ? " · " + esc(j.city) : ""} · ${nameOf(j.owner)}</p>${open ? "<p>" + [customer(j), esc(j.phone), esc(j.note)].filter(Boolean).join(" · ") + "</p>" : ""}<strong>${j.pass ? "Giá nhận " + money(j.pass) : j.offer ? money(j.price) + " · Đã thu " + money(j.paid) : ""}</strong>${open ? depositLine(j) : ""}${j.fee ? " • Thù lao bàn giao " + money(j.fee) : ""}${j.link ? '<p><a rel="noreferrer" target="_blank" href="' + esc(j.link) + '">Mở album ↗</a></p>' : ""}<div class="actions">${buttons}</div>`,
        );
      })
      .join("") || empty
  );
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
          entries = list.filter((j) => j.date === d && j.status >= 0),
          count = entries.length;
        return btn(
          i +
            1 +
            (count
              ? `<small>${entries[0].start}</small>${count > 1 ? "<small>" + count + " lịch</small>" : ""}`
              : ""),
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
const customer = (j) => (j.manual ? esc(j.customer) : nameOf(j.client));
const monthDistance = (d) =>
  12 * (+d.slice(0, 4) - +day().slice(0, 4)) +
  (+d.slice(5, 7) - +day().slice(5, 7));
function period() {
  let d = new Date(day().slice(0, 7) + "-01");
  d.setUTCMonth(d.getUTCMonth() + shift);
  return d.toISOString().slice(0, 7);
}
function manual(id = 0, draft = null) {
  const existing = job(id);
  const j = draft || existing || {};
  const block = existing && !existing.offer;
  const selected =
    filter.date || (page === "jobs" && shift ? period() + "-01" : day());
  const fields =
    (block
      ? ""
      : field(
          "Tên khách hàng",
          "customer",
          "text",
          j.customer,
          "maxlength=600",
        ) +
        field(
          "Số điện thoại",
          "phone",
          "tel",
          j.phone,
          'maxlength=25 autocomplete="tel"',
        ) +
        `<label>Nội dung<textarea name="title" rows="2" maxlength="600" required placeholder="VD. Chụp kỷ yếu lớp 12A">${esc(j.title)}</textarea></label>`) +
    field("Ngày tháng", "date", "date", j.date || selected) +
    '<div class="pair">' +
    field("Bắt đầu", "start", "time", j.start || "08:00") +
    field("Kết thúc", "end", "time", j.end || "10:00") +
    "</div>" +
    (block
      ? ""
      : field(
          "Giá tiền (đồng)",
          "price",
          "number",
          j.price,
          "min=1 max=100000000000 step=1",
        )) +
    (existing
      ? (block
          ? ""
          : `<label>Địa điểm<input name="city" maxlength="600" value="${esc(j.city)}"></label>`) +
        `<label>Ghi chú<textarea name="note" maxlength="600">${esc(j.note)}</textarea></label>`
      : "");
  if (existing) {
    modal(title("Sửa lịch") + form("move", fields, "Lưu lịch", id));
    return;
  }
  modal(
    '<small class="step-label">BƯỚC 1 / 2</small><h2>Tạo lịch cá nhân</h2>' +
      "<form>" +
      fields +
      "<button>Tiếp tục</button></form>",
  );
  const entry = pop.querySelector("form");
  entry.onsubmit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(entry));
    const fail = (message) => (pop.querySelector(".err").textContent = message);
    if (!data.customer.trim() || !data.title.trim())
      return fail("Nhập tên khách hàng và nội dung.");
    if (!/^\+?\d{8,15}$/.test(data.phone.replace(/[ .()-]/g, "")))
      return fail("Số điện thoại cần từ 8 đến 15 chữ số.");
    if (data.start >= data.end)
      return fail("Giờ kết thúc phải sau giờ bắt đầu.");
    if (busy(db, u.id, data.date, data.start, data.end))
      return fail("Khung giờ đã có lịch. Vui lòng chọn giờ khác.");
    depositStep(data);
  };
}

function depositStep(data) {
  const price = Number(data.price);
  modal(`<small class="step-label">BƯỚC 2 / 2</small>
 <h2>Tiền đặt cọc</h2>
 <div class="booking-summary"><b>${esc(data.customer)} · ${esc(data.phone)}</b>
 <div>${esc(data.title)}</div><small>${fmt(data.date)} · ${data.start} – ${data.end}</small>
 <div class="row">Giá buổi chụp<strong>${money(price)}</strong></div></div>
 <form>
 <div class="deposit-rates" role="group" aria-label="Tỷ lệ tiền cọc">
 ${[10, 20, 30].map((rate) => `<button type="button" data-rate="${rate}" aria-pressed="false">${rate}%</button>`).join("")}
 </div>
 ${field("Số tiền khách cần cọc (đồng)", "deposit", "number", "", "min=0 max=" + price + " step=1")}
 <output class="deposit-total" aria-live="polite"></output>
 <label class="deposit-paid"><input type="checkbox" name="paid">Đã nhận cọc · Ghi vào Sổ thu chi</label>
 <div class="pair"><button type="button" class="soft">Quay lại</button><button type="submit">Xác nhận</button></div>
 </form>`);
  const f = pop.querySelector("form"),
    input = f.elements.deposit,
    buttons = f.querySelectorAll("[data-rate]");
  let rate = null;
  function update(next) {
    rate = next;
    if (rate !== null) input.value = depositFor(price, rate);
    for (const button of buttons)
      button.setAttribute(
        "aria-pressed",
        String(+button.dataset.rate === rate),
      );
    f.querySelector("output").textContent = input.validity.valid
      ? "Tiền cọc: " + money(+input.value)
      : "Nhập số tiền từ 0 đến " + money(price);
  }
  for (const button of buttons)
    button.onclick = () => update(+button.dataset.rate);
  input.oninput = () => update(null);
  update(10);
  f.querySelector(".soft").onclick = () => manual(0, data);
  f.onsubmit = async (event) => {
    event.preventDefault();
    const submit = f.querySelector('[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      await api({
        ...data,
        a: "manual",
        depositRate: rate,
        deposit: +input.value,
        depositReceived: f.elements.paid.checked,
      });
    } finally {
      submit.disabled = false;
    }
  };
}
function planner() {
  let all = mine(),
    list = all.filter(
      (j) =>
        j.date.startsWith(filter.date || period()) &&
        (!filter.status || j.status === +filter.status) &&
        [j.title, j.customer, j.phone, db.users[j.client]?.name, j.city]
          .join(" ")
          .toLowerCase()
          .includes((filter.q || "").toLowerCase()),
    );
  return (
    title("Lịch cá nhân", btn("+ Tạo lịch", "manual()", "dark")) +
    `<div class="split"><section>${cal(all)}<div class="actions">${btn("Hôm nay", "shift=0;filter={date:day()};render()") + btn("Cả tháng", "filter={};render()") + btn("Chặn giờ", "dialogForm('Chặn giờ','block',0,hours()+field('Lý do','note'))")}</div></section><section><form class="look" onsubmit="event.preventDefault();filter={...filter,...Object.fromEntries(new FormData(this))};render()"><input name="q" placeholder="Tên khách, SĐT, nội dung" value="${esc(filter.q)}">${sel("", "status", [["", "Trạng thái"], ...states.map((v, i) => [i, v]), [-1, "Đã hủy"]], filter.status, true)}<button>Lọc</button></form><b>${filter.date ? fmt(filter.date) : period().split("-").reverse().join("/")} · ${list.length} lịch</b>${jobs(list)}</section></div>`
  );
}
function openDay(d) {
  page = "jobs";
  filter = { date: d };
  shift = monthDistance(d);
  render();
  scrollTo(0, 0);
}
