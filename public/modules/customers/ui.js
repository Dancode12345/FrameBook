function customersPage() {
  const list=ownJobs().concat(db.passed).sort((a,b)=>
    b.date.localeCompare(a.date)||a.title.localeCompare(b.title,"vi")||
    customer(a).localeCompare(customer(b),"vi"));
  return title("Lịch sử")+(list.map(j=>panel(
    `<div class="history-line"><small>${fmt(j.date)}</small><b>${esc(j.title)}</b>
    <span>${customer(j)}</span><small>${j.archived?"Đã pass":states[j.status]||"Đã huỷ"}</small></div>`
  )).join("")||empty);
}
