function chart() {
  let days = Array.from({ length: 6 }, (_, i) => {
    let d = new Date(month + "-01");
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
  return panel(
    '<b>Thu và chi trong 6 tháng</b><p>Xanh • Thu &nbsp; / &nbsp; Nâu • Chi</p><div class="bars">' +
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
  let future = mine().filter(
      (j) => j.status >= 0 && j.status < 4 && j.date >= day(),
    ),
    pending = mine().filter(
      (j) => j.status === 0 && j.date.startsWith(day().slice(0, 7)),
    ),
    tasks = db.tasks.filter((t) => !t.done && t.date <= day());
  return `<div class="tag">${fmt(day())} &nbsp; · &nbsp; ${u.role}</div>${title("Xin chào, " + esc(u.name), toolsBar())}<div class="row">${picker()}${btn(icon("refresh-cw") + " Làm mới", "api({a:'read'})")}</div>${metrics()}<div class="split"><section>${panel(
    `<div class="row"><b>Lịch sắp tới</b>${go("Xem lịch " + icon("arrow-right"), "jobs")}</div>` +
      future
        .slice(0, 5)
        .map((j) =>
          btn(
            `<small>${fmt(j.date).slice(0, 5)}<strong>${j.start}</strong></small><span>${esc(j.title)}<small>${esc(j.city)} · ${j.end}</small></span><mark>${j.pass ? "Pass lịch" : states[j.status]}</mark>`,
            `openDay('${j.date}')`,
            "agenda",
          ),
        )
        .join("") +
      (future.length ? "" : "<p>Bạn chưa có lịch sắp tới.</p>"),
  )}${chart()}</section><section>${spending()}${panel("<b>Cần xử lý</b>" + btn(pending.length + " yêu cầu chờ xác nhận tháng này", "nav('jobs');filter.status='0';render()", "line") + go(tasks.length + " việc đến hạn hoặc quá hạn", "tasks", "line"))}</section></div><div class="actions">${btn("Sửa giới thiệu", "dialogForm('Cập nhật','bio',0,info('Giới thiệu bản thân'))")}</div>`;
}
