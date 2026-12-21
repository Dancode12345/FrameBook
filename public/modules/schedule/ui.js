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
const paymentLabels = {
  unpaid: "Chưa cọc",
  deposit: "Đã cọc",
  complete: "Hoàn thành",
};
function paymentState(j) {
  if (j.status < 0) return "cancelled";
  if (j.invite || (j.handoff && j.status!==4)) return "delegated";
  if (!j.offer || !j.status) return "pending";
  return j.status === 4 ? "complete" : j.paid > 0 ? "deposit" : "unpaid";
}
function deleteScheduleButton(j) {
  if (!j.manual || j.owner !== u.id || j.client !== u.id || j.invite ||
      j.handoff || ![-1, 1].includes(j.status) ||
      db.cash.some((entry) => entry.job === j.id)) return "";
  return btn("Xoá lịch", `confirmScheduleDelete(${j.id})`, "refund-button");
}
function confirmScheduleDelete(id) {
  const j = job(id);
  if (!j || !deleteScheduleButton(j)) return;
  modal(title("Xoá lịch chụp?") +
    `<p><b>${esc(j.title)} – ${customer(j)}</b></p>
    <p>${fmt(j.date)} · ${esc(j.start)} – ${esc(j.end)}</p>
    <p>Lịch sẽ bị xoá vĩnh viễn và không nằm trong mục Đã huỷ.</p>
    <div class="logout-actions">${btn("Huỷ", "pop.close()")}
    ${action("Xác nhận xoá", "deleteSchedule", id, "logout-confirm")}</div>`);
}
function moreJobActions(id) {
  const j = job(id);
  if (!j || j.owner !== u.id || j.status < 0) return;
  if (j.invite) return modal(title("Đang chờ phản hồi")+passButton(j));
  const edit =
    j.status === 1 && j.manual && !j.handoff ? btn("Sửa lịch", `manual(${id})`) : "";
  const album =
    j.status === 4
      ? btn(
          "Gửi album",
          `dialogForm('Gửi album','album',${id},field('Link chia sẻ HTTPS','info','url'))`,
        )
      : "";
  const contact = j.manual ? "" : btn("Nhắn tin", `chat(${j.client})`);
  modal(
    title("Khác") +
      `<div class="stack">${edit + passButton(j) + contact + album + deleteScheduleButton(j) + (j.handoff ? btn("Chi tiết thu chi", "reviewJob("+id+")") : btn("Huỷ lịch hoàn tiền", `refundDialog(${id})`, "refund-button"))}</div>`,
  );
}
function personalCard(j) {
  const state = paymentState(j),
    id = j.id;
  const formatTime = (time) => {
    const [hour, minute] = time.split(":");
    return Number(hour) + "h" + minute;
  };
  const location = j.city ? " &nbsp;📍" + esc(j.city) : "";
  const contact = [customer(j), esc(j.phone)].filter(Boolean).join(" ");
  const heading = [esc(j.title.toLocaleUpperCase("vi-VN")), contact].filter(Boolean).join(" - ");
  return `<article class="shoot ${state}">
 <h3 class="job-heading">${heading}</h3>
 <small>${fmt(j.date)} ${formatTime(j.start)}-${formatTime(j.end)}${location}</small>
 <p>${esc(j.note || "Không")}</p>
 ${j.invite ? "<mark>Đang chờ phản hồi · "+esc(j.invite.name)+"</mark>" : j.handoff ? "<mark>"+(j.status===4?"Hoàn thành":"Đã cọc · Lịch nhận pass")+"</mark>":""}
 <div class="shoot-bottom"><div class="actions status-tools">
 ${j.status<0 || j.invite || (j.handoff && j.status===4) ? "" : !j.status ? action("Xác nhận lịch","next",id,"dark") : btn("Cập nhật trạng thái", "paymentDialog("+id+")","dark")}
 ${btn("Hoá đơn","invoice("+id+")")}
 ${j.status>=0 ? btn("Khác","moreJobActions("+id+")"):deleteScheduleButton(j)}
 </div><small>${money(j.handoff?.fee ?? j.price)}</small></div>
 ${j.link ? `<a href="${esc(j.link)}" target="_blank" rel="noreferrer">Mở album ↗</a>` : ""}
 </article>`;
}
function paymentDialog(id) {
  const passed=job(id)?.handoff;
  if (passed) return modal(title("Đã cọc · Lịch nhận pass")+
    "<p>Hoàn thành để ghi thu "+money(passed.fee)+" tiền công.</p>"+
    btn("Hoàn thành", "api({a:'settle',id:"+id+",state:'complete'})","dark"));
  const j = job(id),
    paid = j.paid,
    due = j.depositDue || (paid < j.price ? paid : 0),
    actual = j.status === 1 && paid > 0 ? paid : j.actualDeposit || due;
  const choices = due ? [["agreed", "Theo cọc hẹn · " + money(due)]] : [];
  choices.push(["actual", "Đã thu số tiền khác"]);
  modal(
    title("Cập nhật trạng thái") +
      `<p>${esc(j.title)} · ${money(j.price)}</p><form>
 ${sel("Trạng thái", "state", Object.entries(paymentLabels), paymentState(j))}
 <div class="payment-choice">${due ? sel("Tiền cọc", "mode", choices, actual === due ? "agreed" : "actual") : ""}</div>
 <div class="payment-input">
 ${field("Đã thu (VNĐ)", "deposit", "number", actual || "", "min=1 max=" + j.price)}
 <small>Nhập tổng tiền cọc đã nhận của lịch này. Chi tiêu chỉ ghi phần chênh lệch.</small>
 </div>
 <output class="booking-summary" aria-live="polite"></output><button>Xác nhận</button></form>`,
  );
  const f = pop.querySelector("form"),
    state = f.elements.state,
    input = f.elements.deposit;
  function update() {
    const depositing = state.value === "deposit";
    f.querySelector(".payment-choice").hidden = !depositing;
    const needs = depositing && (!due || f.elements.mode.value === "actual");
    input.disabled = !needs;
    f.querySelector(".payment-input").hidden = !needs;
    const target =
      state.value === "complete"
        ? j.price
        : state.value === "deposit"
          ? (needs ? +digitsOf(input.value) : due)
          : 0;
    if (needs && (!Number.isSafeInteger(target) || target < 1 || target > j.price)) {
      f.querySelector("output").textContent = "Nhập từ 1 ₫ đến " + money(j.price);
      return;
    }
    const delta = target - paid;
    f.querySelector("output").textContent =
      "Đã ghi sổ " +
      money(paid) +
      " · " +
      (delta > 0
        ? "Ghi thêm " + money(delta)
        : delta < 0
          ? "Ghi hoàn " + money(-delta)
          : "Không phát sinh giao dịch");
  }
  state.onchange = update;
  if (f.elements.mode) f.elements.mode.onchange = update;
  input.addEventListener("input", update);
  update();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const submit = f.querySelector("button");
    submit.disabled = true;
    await api({
      a: "settle",
      id,
      state: state.value,
      ...(state.value === "deposit" ? {
        actualDeposit: input.disabled ? due : +digitsOf(input.value)
      } : {}),
      expected: paid,
      expectedPrice: j.price,
      expectedStatus: j.status,
    });
    submit.disabled = false;
  };
}
function refundDialog(id) {
  const j = job(id);
  modal(
    title("Huỷ lịch và hoàn tiền?") +
      `<p>${esc(j.title)} · ${fmt(j.date)}</p>
 <div class="booking-summary">Số tiền ghi hoàn <b>${money(j.paid)}</b></div>
 <p>Chi phí phát sinh vẫn được giữ lại. Bạn tự hoàn tiền cho khách, FrameBook chỉ ghi sổ.</p>
 <div class="pair">${btn("Quay lại", "pop.close()")}${btn("Xác nhận huỷ", `api({a:'cancel',id:${id},expected:${j.paid}})`, "logout-confirm")}</div>`,
  );
}
const vnTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const clockLabel = () => fmt(day()) + " · " + vnTime.format(new Date());
setInterval(() => {
  const clock = $("#vn-clock");
  if (!clock) return;
  if (clock.dataset.date !== day()) {
    render();
    return;
  }
  clock.textContent = clockLabel();
}, 1000);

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
        if (own && j.offer) return personalCard(j);
        if (own && r === 1 && (j.manual || !j.offer))
          buttons += btn("Sửa lịch", "manual(" + id + ")");
        if (own && r === 4 && j.offer)
          buttons += btn("Ghi thu chi", "cashForm(" + id + ")");
        if (open && r >= 0 && r < 2 && (!j.paid || own) && !j.transferred)
          buttons += btn(
            "Hủy lịch",
            own && j.offer
              ? `refundDialog(${id})`
              : `if(confirm('Hủy lịch này?'))api({a:'cancel',id:${id}})`,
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
          `<div class="row"><b>#${id} · ${esc(j.title)}</b><mark>${states[r] || "Đã hủy"}</mark></div><p>${fmt(j.date)} &nbsp; ${j.start} – ${j.end}${j.city ? " · " + esc(j.city) : ""} · ${nameOf(j.owner)}</p>${open ? "<p>" + [customer(j), esc(j.phone), esc(j.note)].filter(Boolean).join(" · ") + "</p>" : ""}<strong>${j.offer ? money(j.price) + " · Đã thu " + money(j.paid) : ""}</strong>${open ? depositLine(j) : ""}${j.link ? '<p><a rel="noreferrer" target="_blank" href="' + esc(j.link) + '">Mở album ↗</a></p>' : ""}<div class="actions">${buttons}</div>`,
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
          entries = list.filter((j) => j.date === d && j.status > 0 && j.offer),
          count = entries.length;
        const requested = list.some((j) => j.date === d && j.status === 0);
        const blocked = list.some(
          (j) => j.date === d && !j.offer && j.status > 0,
        );
        const cls = [
          "day-cell",
          "load-" + Math.min(count, 4),
          filter.date === d ? "selected" : "",
          d === day() ? "today" : "",
        ].join(" ");
        const label = [
          fmt(d),
          count && count + " job",
          blocked && "Bận",
          requested && "Chờ xác nhận",
        ]
          .filter(Boolean)
          .join(", ");
        const tone = page==="tasks" ? (count ? "occupied":"blank") :
          entries.some(j=>j.invite || (j.handoff && j.status!==4)) ? "waiting" :
          count && entries.every(j=>j.status===4) ? "occupied":"";
        return `<button type="button" class="${cls} ${tone}" aria-label="${label}" aria-pressed="${filter.date === d}" onclick="filter.date=filter.date==='${d}'?'':'${d}';render()">${i + 1}</button>`;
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
        `<label>Nội dung<textarea class="shoot-title" name="title" rows="2" maxlength="600" required placeholder="VD. Chụp kỷ yếu lớp 12A">${esc(j.title)}</textarea></label>`) +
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
    (existing || !block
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
    const data = valuesOf(entry);
    const fail = (message) => (pop.querySelector(".err").textContent = message);
    if (!data.customer.trim() || !data.title.trim())
      return fail("Nhập tên khách hàng và nội dung.");
    if (!/^\+?\d{8,15}$/.test(data.phone.replace(/[ .()-]/g, "")))
      return fail("Số điện thoại cần từ 8 đến 15 chữ số.");
    if (data.start >= data.end)
      return fail("Giờ kết thúc phải sau giờ bắt đầu.");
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
 <label class="deposit-paid"><input type="checkbox" name="paid">Đã nhận cọc · Ghi vào Chi tiêu</label>
 <div class="pair"><button type="button" class="soft">Quay lại</button><button type="submit">Xác nhận</button></div>
 </form>`);
  const f = pop.querySelector("form"),
    input = f.elements.deposit,
    buttons = f.querySelectorAll("[data-rate]");
  let rate = null;
  function update(next) {
    rate = next;
    if (rate !== null) {
      input.value = groupDong(depositFor(price, rate));
      input.setCustomValidity("");
    }
    for (const button of buttons)
      button.setAttribute(
        "aria-pressed",
        String(+button.dataset.rate === rate),
      );
    f.querySelector("output").textContent = input.validity.valid
      ? "Tiền cọc: " + money(+digitsOf(input.value))
      : "Nhập số tiền từ 0 đến " + money(price);
  }
  for (const button of buttons)
    button.onclick = () => update(+button.dataset.rate);
  input.addEventListener("input", () => update(null));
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
        deposit: +digitsOf(input.value),
        depositReceived: f.elements.paid.checked,
      });
    } finally {
      submit.disabled = false;
    }
  };
}
function scheduleTab(j) {
  return j.status < 0 ? "cancelled" : j.status === 4 ? "complete" : "active";
}
function planner() {
  const all = mine(),
    group = filter.group || "active";
  // Ngày được chọn chỉ dùng để đánh dấu và điền sẵn khi tạo lịch.
  const selectedMonth = period();
  const scoped = all.filter(
    (j) => j.date.startsWith(selectedMonth) && scheduleTab(j) === group,
  );
  const list = scoped.filter((j) => j.offer && j.status !== 0);
  const other = scoped.filter((j) => !j.offer || j.status === 0);
  const tabs = [
    ["active", "Lịch chính"],
    ["cancelled", "Đã huỷ"],
    ["complete", "Đã hoàn thành"],
  ]
    .map(
      ([key, label]) =>
        `<button type="button" aria-pressed="${group === key}" onclick="filter.group='${key}';render()">${label}</button>`,
    )
    .join("");
  const additional = other.length
    ? `<details class="panel"><summary>Yêu cầu và giờ bận (${other.length})</summary>${jobs(other)}</details>`
    : "";
  return (
    title("Lịch cá nhân", btn("+ Tạo lịch", "manual()", "dark")) +
    `<div class="split planner"><section class="month-pane">
    <div class="row vn-time"><small>Giờ Việt Nam</small><strong id="vn-clock" data-date="${day()}">${clockLabel()}</strong></div>
    ${cal(all)}</section><section>
    <div class="schedule-tabs" role="group" aria-label="Nhóm lịch">${tabs}</div>
    ${list.length ? jobs(list) : additional ? "" : empty}${additional}</section></div>`
  );
}
function openDay(d) {
  page = "jobs";
  filter = { date: d };
  shift = monthDistance(d);
  render();
  scrollTo(0, 0);
}
