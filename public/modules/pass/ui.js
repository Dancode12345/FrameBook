function passPage() {
  return (
    title("Pass lịch", go("Lịch của tôi", "jobs", "dark")) +
    panel(
      "Để chuyển lịch, chọn Pass lịch trên một buổi chụp đã xác nhận. Khách hàng duyệt người thay trước khi bàn giao.",
    ) +
    jobs(db.jobs.filter((j) => j.pass))
  );
}
function passActions(j, own, client) {
  let buttons = "",
    id = j.id,
    open = own || client;
  if (!open)
    buttons +=
      j.candidate == null
        ? action("Ứng tuyển", "take", id, "dark")
        : j.candidate === u.id
          ? "Đã ứng tuyển"
          : "Đang xét duyệt";
  if (own && j.candidate != null && !j.ready)
    buttons += action("Duyệt " + nameOf(j.candidate), "approve", id, "dark");
  if (j.ready && client)
    buttons += action(
      "Đồng ý chuyển cho " + nameOf(j.candidate),
      "transfer",
      id,
      "dark",
    );
  if (own || client) buttons += action("Dừng chuyển lịch", "reject", id);
  return buttons;
}
function passButton(j) {
  if (
    j.manual ||
    j.status !== 1 ||
    db.offers.find((o) => o.id === j.offer)?.type === 5
  )
    return "";
  return btn(
    "Pass lịch",
    "dialogForm('Pass lịch','pass'," + j.id + ",amount())",
  );
}
