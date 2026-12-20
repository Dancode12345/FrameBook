function newTask() {
  dialogForm(
    "Thêm công việc",
    "task",
    0,
    '<div class="pair">' +
      field("Ngày tháng", "date", "date", filter.date || (shift ? period()+"-01" : day())) +
      field("Thời gian", "time", "time", "08:00") +
      "</div>" +
      field("Địa điểm", "place", "text", "", "maxlength=600") +
      '<label>Nội dung<textarea name="name" rows="3" required maxlength="600"></textarea></label>',
  );
}
function tasksPage(){
  const events=db.tasks.map((t,index)=>({...t,index,offer:true,status:1}))
    .concat(mine().filter(j=>j.status>0 && j.offer)
      .map(j=>({...j,time:j.start})));
  const chosen=filter.date || period();
  const list=events.filter(t=>t.date.startsWith(chosen))
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return title("Công việc",btn("+ Thêm việc","newTask()","dark"))+
    `<div class="row vn-time">Giờ Việt Nam <strong id="vn-clock" data-date="${day()}">${clockLabel()}</strong></div>
    <div class="task-month">${cal(events)}</div>`+
    title(filter.date?fmt(filter.date):"Lịch trình trong tháng",filter.date?btn("Cả tháng","filter.date='';render()"):"")+
    (list.map(t=>panel(`<div class="row"><div class="task-details">
    <small>${fmt(t.date)} · ${esc(t.time)}${t.end?"–"+t.end:""}</small>
    <b>${t.id?esc(t.title)+" · "+customer(t):esc(t.name)}</b>
    <small>${icon("map-pin")}${esc(t.place||t.city||"Chưa có địa điểm")}</small></div>
    ${t.id?btn("Lịch chụp",`openDay('${t.date}');filter.group='${scheduleTab(t)}';render()`):
      action(t.done?"Mở lại":"Hoàn tất","done",t.index)}</div>`)).join("")||empty);
}
