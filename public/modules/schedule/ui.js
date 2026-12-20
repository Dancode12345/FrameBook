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
          `<div class="row"><b>#${id} · ${esc(j.title)}</b><mark>${j.pass ? (j.ready ? "Chờ khách đồng ý" : "Đang pass") : states[r] || "Đã hủy"}</mark></div><p>${fmt(j.date)} &nbsp; ${j.start} – ${j.end} · ${esc(j.city)} · ${nameOf(j.owner)}</p>${open ? "<p>" + customer(j) + " · " + esc(j.note) + "</p>" : ""}<strong>${j.pass ? "Giá nhận " + money(j.pass) : j.offer ? money(j.price) + " · Đã thu " + money(j.paid) : ""}</strong>${j.fee ? " • Thù lao bàn giao " + money(j.fee) : ""}${j.link ? '<p><a rel="noreferrer" target="_blank" href="' + esc(j.link) + '">Mở album ↗</a></p>' : ""}<div class="actions">${buttons}</div>`,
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
const customer = (j) => (j.manual ? esc(j.customer) : nameOf(j.client));
const monthDistance = (d) =>
  12 * (+d.slice(0, 4) - +day().slice(0, 4)) +
  (+d.slice(5, 7) - +day().slice(5, 7));
function period() {
  let d = new Date(day().slice(0, 7) + "-01");
  d.setUTCMonth(d.getUTCMonth() + shift);
  return d.toISOString().slice(0, 7);
}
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
function openDay(d) {
  page = "jobs";
  filter = { date: d };
  shift = monthDistance(d);
  render();
  scrollTo(0, 0);
}
