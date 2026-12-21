function newTask() {
  dialogForm(
    "Thêm công việc",
    "task",
    0,
    '<div class="pair">' +
      field("Ngày tháng", "date", "date", day()) +
      field("Thời gian", "time", "time", "08:00") +
      "</div>" +
      field("Địa điểm", "place", "text", "", "maxlength=600") +
      '<label>Nội dung<textarea name="name" rows="3" required maxlength="600"></textarea></label>',
  );
}
function confirmTaskDelete(uid) {
  const task = db.tasks.find((item) => item.uid === uid);
  if (!task) return;
  modal(title("Xoá lịch công việc?") +
    `<p><b>${esc(task.name)}</b></p><p>${fmt(task.date)} · ${esc(task.time)}</p>
    <p>Bạn sẽ không thể khôi phục công việc này.</p>
    <div class="logout-actions">${btn("Huỷ", "pop.close()")}
    ${btn("Xác nhận xoá", `api({a:'deleteTask',uid:${uid}})`, "logout-confirm")}</div>`);
}
function tasksPage() {
  // Giữ chỉ số gốc theo chủ sở hữu khi đổi thứ tự hiển thị.
  const now = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16);
  const groups = [[], [], []];
  db.tasks.forEach((task, index) => {
    const at = task.date + "T" + (task.time || "23:59");
    groups[task.done ? 2 : at < now ? 1 : 0].push({ task, index, at });
  });
  const sections = groups
    .map((items, group) => {
      if (!items.length) return "";
      items.sort((a, b) => (group ? -1 : 1) * a.at.localeCompare(b.at));
      return (
        "<h3>" +
        ["Sắp tới", "Quá hạn", "Đã hoàn thành"][group] +
        "</h3>" +
        items
          .map(({ task: t, index }) =>
            panel(`<div class="row"><div class="task-details"><small>${icon("calendar-days")}${fmt(t.date)} · ${esc(t.time || "Chưa có giờ")}</small>
        <b>${esc(t.name)}</b><small>${icon("map-pin")}${esc(t.place || "Chưa có địa điểm")}</small></div>
        <div class="stack">
        ${btn(t.done ? "Mở lại" : "Hoàn tất", `api({a:'done',id:${index},uid:${t.uid}})`)}
        ${btn("Xoá lịch", `confirmTaskDelete(${t.uid})`, "refund-button")}</div></div>`),
          )
          .join("")
      );
    })
    .join("");
  return (
    title("Công việc", btn("+ Thêm việc", "newTask()", "dark")) +
    (sections || empty)
  );
}
