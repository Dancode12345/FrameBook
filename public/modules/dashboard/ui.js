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
      '<div class="bars">' +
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
  const goal = db.goals[month] || 0;
  const income = sum(monthRows().filter(c=>c.price>0 || c.refund));
  const percent = goal ? Math.max(0,Math.round(income/goal*100)) : 0;
  const label = month===day().slice(0,7) ? "KPI tháng này:" : "KPI "+month.split("-").reverse().join("/") + ":";
  return panel(`<div class="row"><b>${label}</b>${btn(goal?"Sửa KPI":"Đặt KPI","budgetForm()")}</div>
    <h3>${money(income)}${goal ? " / "+money(goal):""}</h3>
    ${goal ? `<progress class="limit" max="100" value="${Math.min(percent,100)}"></progress><p>${percent}% · ${income>=goal?"Đã đạt mục tiêu":"Còn "+money(goal-income)}</p>` : "<p>Chưa đặt mục tiêu thu nhập.</p>"}`);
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
    ["Job tháng này", totals.monthlyJobs,"calendar-days"],
    ["Tiền thu tháng này",money(totals.monthlyIncome),"arrow-down-left"],
    ["Số job tích luỹ", totals.lifetimeJobs,"camera"],
    ["Tổng tiền tích luỹ", money(totals.lifetimeIncome),"wallet"],
  ];
  const upcoming = jobs
    .filter(
      (j) =>
        j.status < 4 &&
        j.date + "T" + j.end >
          new Date(Date.now() + 25200000).toISOString().slice(0, 16),
    )
    .slice(0, 5);
  return `<div class="row profile-row"><div class="profile-intro">
    ${btn(u.avatar ? '<img alt="Ảnh đại diện" src="'+esc(u.avatar)+'">' : icon("camera"),"profileForm()","portrait")}
    <div><h2>Xin chào, ${esc(u.nickname || u.name)}</h2>
    ${u.bio ? "<p>"+esc(u.bio)+"</p>":""}
    ${btn("Cập nhật hồ sơ","profileForm()","plain")}</div></div>${toolsBar()}</div>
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
     ([name, value, symbol]) =>
       `<div class="overview-card"><div class="row">${name}${icon(symbol)}</div><strong>${value}</strong></div>`,
   )
   .join("")}</section></div>
 <div class="actions">${btn("Tài khoản nhận cọc", "payoutForm()") + (demo?"":btn("Đổi mật khẩu","passwordDialog()")) + btn(icon("refresh-cw") + " Làm mới", "api({a:'read'})")}</div>`;
}

function profileForm() {
  modal(title("Cập nhật hồ sơ")+ `<form>
    <label>Ảnh đại diện<input type="file" accept="image/*" id="photo"></label>
    <label>Biệt danh<input name="nickname" maxlength="50" value="${esc(u.nickname)}"></label>
    <label>Tiểu sử<textarea name="bio" rows="4" maxlength="600">${esc(u.bio)}</textarea></label>
    <button>Lưu hồ sơ</button></form>`);
  pop.querySelector("form").onsubmit=async function(e){
    e.preventDefault();
    const data=valuesOf(this), file=this.querySelector("#photo").files[0];
    let avatar=u.avatar || "";
    if(file) {
      try {
        const img=await createImageBitmap(file), canvas=document.createElement("canvas");
        canvas.width=canvas.height=320;
        const size=Math.min(img.width,img.height);
        canvas.getContext("2d").drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,320,320);
        img.close();
        avatar=canvas.toDataURL("image/jpeg",0.84);
      } catch {pop.querySelector(".err").textContent="Không đọc được ảnh. Hãy chọn ảnh khác.";return;}
    }
    api({a:"profile",...data,avatar});
  };
}
