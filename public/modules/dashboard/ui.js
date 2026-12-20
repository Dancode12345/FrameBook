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
function dashboardTotals(jobs, cash, passedCount, current) {
  const receipts = cash.filter((c) => !c.void && (c.price > 0 || c.refund));
  const total = (rows) => rows.reduce((n, c) => n + c.price, 0);
  return {
    monthlyJobs: jobs.filter((j) => j.date.startsWith(current)).length,
    monthlyIncome: total(receipts.filter((c) => c.date.startsWith(current))),
    lifetimeJobs: jobs.length + passedCount,
    lifetimeIncome: total(receipts.filter((c) => c.job > 0)),
  };
}
function overview() {
  const current = day().slice(0, 7);
  const jobs = ownJobs().filter((j) => j.status > 0);
  const totals = dashboardTotals(jobs, db.cash, db.passedCount, current);
  const numbers = [
    [
      "Job tháng này",
      totals.monthlyJobs,
      "Theo ngày chụp · " + current.slice(5) + "/" + current.slice(0, 4),
      "calendar-days",
    ],
    [
      "Tiền thu tháng này",
      money(totals.monthlyIncome),
      "Theo ngày thu, đã trừ hoàn tiền",
      "arrow-down-left",
    ],
    [
      "Số job tích luỹ",
      totals.lifetimeJobs,
      jobs.length + " job đã nhận · " + db.passedCount + " job đã pass",
      "camera",
    ],
    [
      "Tổng tiền tích luỹ",
      money(totals.lifetimeIncome),
      "Tiền cọc và tiền công sau hoàn tiền",
      "wallet",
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
 <div class="overview-layout"><section class="overview-main">${panel(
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
 )}${chart(current)}</section>
 <section class="overview-stats" aria-label="Thống kê công việc">${numbers
   .map(
     ([name, value, hint, symbol]) =>
       `<div class="overview-card"><div class="row">${name}${icon(symbol)}</div><strong>${value}</strong><small>${hint}</small></div>`,
   )
   .join("")}</section></div>
 <div class="actions">${btn("Tài khoản nhận cọc", "payoutForm()") + btn("Sửa giới thiệu", "dialogForm('Cập nhật','bio',0,info('Giới thiệu bản thân'))") + btn(icon("refresh-cw") + " Làm mới", "api({a:'read'})")}</div>`;
}
