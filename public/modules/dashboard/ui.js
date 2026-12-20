function chart(endMonth = month) {
  let days = Array.from({ length: 6 }, (_, i) => {
    let d = new Date(endMonth + "-01");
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
  const income = days.reduce((n, d) => n + d[1], 0),
    cost = days.reduce((n, d) => n + d[2], 0);
  return panel(
    `<b>Tổng thu chi trong 6 tháng</b><div class="six-totals"><span>Thu<strong>${money(income)}</strong></span><span>Chi<strong>${money(cost)}</strong></span><span>Chênh lệch<strong>${money(income - cost)}</strong></span></div>` +
      '<p>Xanh • Thu &nbsp; / &nbsp; Nâu • Chi</p><div class="bars">' +
      days
        .map(
          ([m, a, b]) =>
            `<div><div title="${money(a)} / ${money(b)}"><i style="height:${(a / max) * 90 + 2}px"></i><i style="height:${(b / max) * 90 + 2}px"></i></div>${m.slice(5)}/${m.slice(2, 4)}</div>`,
        )
        .join("") +
      "</div>",
  );
}

const toolsBar = () =>
  '<div class="actions">' +
  btn(icon("plus") + " Tạo lịch", "manual()", "dark") +
  btn(icon("arrow-up-right") + " Ghi chi", "cashForm(0,0,'Chi')") +
  btn(icon("arrow-down-left") + " Ghi thu", "cashForm(0)") +
  "</div>";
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
    ]
      .map(([i, t, n]) =>
        go(
          "<small>" + icon(i) + t + "</small><strong>" + money(n) + "</strong>",
          "cash",
          "tile",
        ),
      )
      .join("") +
    "</div>"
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
  const current = day().slice(0, 7);
  const prior = new Date(current + "-01T00:00:00Z");
  prior.setUTCMonth(prior.getUTCMonth() - 1);
  const last = prior.toISOString().slice(0, 7),
    label = last.slice(5) + "/" + last.slice(0, 4);
  const jobs = ownJobs().filter((j) => j.status > 0);
  const netReceived = (prefix) =>
    sum(
      db.cash.filter(
        (c) => c.date.startsWith(prefix) && (c.price > 0 || c.refund),
      ),
    );
  const numbers = [
    ["Job đã nhận", jobs.length, "Lịch đã xác nhận, chưa huỷ"],
    ["Job đã pass", db.passedCount, "Đã bàn giao cho người khác"],
    [
      "Số tiền đã nhận",
      money(netReceived("")),
      "Tất cả các tháng, đã trừ hoàn tiền",
    ],
    ["Tiền thu tháng trước", money(netReceived(last)), label],
    [
      "Job tháng trước",
      jobs.filter((j) => j.date.startsWith(last)).length,
      label + " · Theo ngày chụp",
    ],
  ];
  const upcoming = jobs
    .filter(
      (j) =>
        j.status < 4 &&
        j.date + "T" + j.end >
          new Date(Date.now() + 25200000).toISOString().slice(0, 16),
    )
    .slice(0, 5);
  return `<div class="tag">${fmt(day())} · Photographer</div>
 ${title("Xin chào, " + esc(u.name), toolsBar())}
 <div class="overview-stats">${numbers.map(([name, value, hint]) => `<div class="tile"><small>${name}</small><strong>${value}</strong><small>${hint}</small></div>`).join("")}</div>
 <div class="split"><section>${chart(current)}</section><section>${panel(
   title("Lịch sắp tới", go("Xem lịch", "jobs")) +
     (upcoming
       .map((j) =>
         btn(
           `<small>${fmt(j.date)}<strong>${j.start}</strong></small><span>${customer(j)} ${esc(j.phone)}<small>${esc(j.title)}</small></span>`,
           `openDay('${j.date}')`,
           "agenda",
         ),
       )
       .join("") || "<p>Chưa có lịch sắp tới.</p>"),
 )}</section></div>
 <div class="actions">${btn("Tài khoản nhận cọc", "payoutForm()") + btn("Sửa giới thiệu", "dialogForm('Cập nhật','bio',0,info('Giới thiệu bản thân'))") + btn(icon("refresh-cw") + " Làm mới", "api({a:'read'})")}</div>`;
}
