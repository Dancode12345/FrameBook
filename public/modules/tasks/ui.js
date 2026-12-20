function tasksPage() {
  return (
    title(
      "Công việc",
      btn(
        "+ Thêm việc",
        `dialogForm('Thêm việc','task',0,field('Nội dung','name')+dateField())`,
        "dark",
      ),
    ) +
    (db.tasks
      .map((t, i) =>
        panel(
          title(
            esc(t.name),
            action(t.done ? "Đã xong" : "Hoàn tất", "done", i),
          ) + fmt(t.date),
        ),
      )
      .join("") || empty)
  );
}
