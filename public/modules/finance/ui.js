let financeFilter = {};
const ownJobs = () => mine().filter((j) => j.owner === u.id && j.offer);
const sum = (arr) => arr.reduce((a, c) => a + c.price, 0);
const monthRows = () =>
  db.cash
    .filter((c) => c.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));
function budgetForm() {
  modal(
    title("Hạn mức chi") +
      form(
        "budget",
        field("Tháng", "month", "month", month) +
          field(
            "Giới hạn chi tiêu (0 để tắt)",
            "price",
            "number",
            db.budgets[month] || 0,
            "min=0",
          ),
      ),
  );
}
function picker() {
  return `<input aria-label="Tháng báo cáo" class="period" type="month" value="${month}" onchange="if(this.value){month=this.value;financeFilter={};render()}">`;
}
const categories = [
  "Đặt cọc",
  "Tiền công",
  "Chi phí job",
  "Chụp ảnh",
  "Hậu kỳ",
  "Thiết bị",
  "Di chuyển",
  "Ăn uống",
  "Nhân sự",
  "Studio",
  "Quảng cáo",
  "Cá nhân",
  "Khác",
];
function cashForm(id = 0, uid = 0, kind = "Thu", price = "") {
  let c = db.cash.find((r) => r.uid === uid);
  modal(
    title(uid ? "Sửa giao dịch" : "Ghi giao dịch") +
      form(
        "cash",
        `<input type="hidden" name="uid" value="${uid || ""}">` +
          '<div class="pair">' +
          sel(
            "Loại",
            "out",
            [
              ["Thu", "Thu"],
              ["Chi", "Chi"],
            ],
            c ? (c.price > 0 ? "Thu" : "Chi") : kind,
          ) +
          sel(
            "Danh mục",
            "category",
            categories.map((x) => [x, x]),
            c?.category || "Khác",
          ) +
          "</div>" +
          field(
            "Số tiền (đồng)",
            "price",
            "number",
            c ? Math.abs(c.price) : price,
            "min=1",
          ) +
          field(
            "Nội dung",
            "name",
            "text",
            c?.name || (price ? "Thanh toán lịch #" + id : ""),
          ) +
          field(
            "Ngày giao dịch",
            "date",
            "date",
            c?.date || day(),
            "max=" + day(),
          ) +
          sel(
            "Gắn với lịch",
            "job",
            [
              [0, "Giao dịch riêng"],
              ...ownJobs()
                .filter((j) => j.status >= 1 || j.id === c?.job)
                .map((j) => [
                  j.id,
                  "#" + j.id + " · " + j.title + " · " + fmt(j.date),
                ]),
            ],
            c?.job || id,
          ),
        "Lưu giao dịch",
      ),
  );
}
function filteredCash() {
  let f = financeFilter;
  return monthRows().filter(
    (c) =>
      (!f.cat || f.cat === (c.category || "Khác")) &&
      (!f.kind || Math.sign(c.price) === +f.kind) &&
      (!f.q ||
        [c.name, c.job ? "#" + c.job : "", job(c.job)?.title]
          .join(" ")
          .toLowerCase()
          .includes(f.q.toLowerCase())),
  );
}
function ledger() {
  let rows = filteredCash();
  return (
    title("Chi tiêu", btn("+ Ghi giao dịch", "cashForm()", "dark")) +
    picker() +
    metrics() +
    '<div class="split">' +
    chart() +
    spending() +
    "</div>" +
    title("Giao dịch", btn("Xuất CSV", "csv()")) +
    `<form class="look" onsubmit="event.preventDefault();financeFilter=Object.fromEntries(new FormData(this));render()"><input name="q" value="${esc(financeFilter.q)}" placeholder="Nội dung, #mã lịch">${
      sel(
        "",
        "kind",
        [
          ["", "Thu và chi"],
          [1, "Thu"],
          [-1, "Chi"],
        ],
        financeFilter.kind,
        true,
      ) +
      sel(
        "",
        "cat",
        [
          ["", "Mọi danh mục"],
          ...[...categories, "Hoàn tiền"].map((x) => [x, x]),
        ],
        financeFilter.cat,
        true,
      )
    }<button>Lọc</button>${btn("Đặt lại", "financeFilter={};render()")}</form><p>${rows.length} giao dịch · Chênh lệch sau lọc ${money(sum(rows))}</p>` +
    panel(
      rows
        .map(
          (c) =>
            `<div class="line"><span>${esc(c.name)}<small>${fmt(c.date)} · ${esc(c.category || "Khác")} ${c.job ? " · #" + c.job : ""}</small></span><strong class="${c.price < 0 ? "loss" : "gain"}">${money(c.price)}</strong><div class="actions">${c.automatic || (c.price > 0 && (job(c.job)?.settled || job(c.job)?.status === -1 || (job(c.job)?.owner !== u.id && c.job))) ? "" : btn("Sửa", `cashForm(0,${c.uid})`) + btn("Hủy", `if(confirm('Hủy giao dịch này?'))api({a:'void',uid:${c.uid}})`)}</div></div>`,
        )
        .join("") || "Chưa có giao dịch phù hợp.",
    ) +
    jobLedger()
  );
}
function downloadCSV(file, rows) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          rows
            .map((row) =>
              row
                .map((v) =>
                  typeof v === "number"
                    ? v
                    : '"' +
                      String(v)
                        .replace(/^([\s]*[+=@-])/, "'$1")
                        .replaceAll('"', '""') +
                      '"',
                )
                .join(";"),
            )
            .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  a.download = file + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function csv() {
  downloadCSV("FrameBook-" + month, [
    ["Ngày", "Nội dung", "Danh mục", "Số tiền", "Lịch"],
    ...filteredCash().map((c) => [
      c.date,
      c.name,
      c.category || "Khác",
      c.price,
      c.job || "",
    ]),
  ]);
}

function jobTotals(id) {
  const rows = db.cash.filter((c) => c.job === id);
  const income = rows.filter((c) => c.price > 0),
    expenses = rows.filter((c) => c.price < 0 && !c.refund),
    refunds = rows.filter((c) => c.refund);
  return { income, expenses, refunds, net: sum(rows) };
}
function netLabel(value) {
  return `<strong class="${value < 0 ? "loss" : "gain"}">(${value > 0 ? "+" : ""}${money(value)})</strong>`;
}
function jobLedger() {
  const items = ownJobs()
    .filter((j) => j.status !== 0)
    .reverse();
  return (
    title("Thu chi từng job") +
    "<p>Tất cả các tháng · Thực nhận = Thu − Hoàn tiền − Chi phí</p>" +
    (items
      .map((j) => {
        const { income, expenses, refunds, net } = jobTotals(j.id);
        return `<div class="panel job-summary"><div>
 <small>#${j.id} · ${fmt(j.date)} · ${customer(j)} ${j.status < 0 ? "· Đã huỷ" : ""}</small>
 <div class="actions"><b>${esc(j.title)}</b>${netLabel(net)}</div>
 <small>Thu ${money(sum(income))} · Chi ${money(Math.abs(sum(expenses)))}${refunds.length ? " · Hoàn " + money(-sum(refunds)) : ""}</small></div>
 ${btn("Xem xét", `reviewJob(${j.id})`)}</div>`;
      })
      .join("") || empty)
  );
}
function reviewJob(id) {
  const j = job(id),
    { income, expenses, refunds, net } = jobTotals(id);
  const section = (
    label,
    rows,
  ) => `<h3 class="row">${label}<strong>${money(Math.abs(sum(rows)))}</strong></h3>
 ${rows.map((c) => `<div class="row job-entry"><span>${esc(c.name)}<small>${fmt(c.date)}</small></span><strong>${money(Math.abs(c.price))}</strong></div>`).join("") || "<small>Chưa phát sinh</small>"}`;
  modal(`<small>#${id} · ${fmt(j.date)} · ${customer(j)}</small><h2>${esc(j.title)}</h2>
 <div class="booking-summary row">Thực nhận ${netLabel(net)}</div>
 ${section("Thu", income)}${refunds.length ? section("Hoàn tiền", refunds) : ""}
 ${section("Chi", expenses)}
 <form>${field("Nội dung chi phí", "name", "text", "", "maxlength=600")}${amount()}<button>Thêm khoản chi</button></form>`);
  const f = pop.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const submit = f.querySelector("button");
    if (submit.disabled) return;
    submit.disabled = true;
    if (
      await api({
        a: "cash",
        job: id,
        out: "Chi",
        category: "Chi phí job",
        date: day(),
        ...valuesOf(f),
      })
    )
      reviewJob(id);
    submit.disabled = false;
  };
}
