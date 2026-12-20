function offer() {
  modal(
    title("Đăng dịch vụ") +
      form(
        "offer",
        sel("Danh mục", "type", serviceCatalog) +
          field("Tên gói", "title") +
          sel("Khu vực", "city", [
            ["", "Chọn tỉnh, thành"],
            ...provinceOptions,
          ]) +
          amount() +
          info("Nội dung gói"),
        "Đăng gói",
      ),
  );
}
function servicesPage() {
  return (
    title("Gói dịch vụ", btn("+ Tạo gói", "offer()", "dark")) +
    db.offers
      .filter((o) => o.owner === u.id)
      .map((o) =>
        panel(
          title(
            esc(o.title),
            action(o.hidden ? "Hiện lại" : "Ẩn gói", "hide", o.id),
          ) +
            nameOf(o.owner) +
            " · " +
            money(o.price),
        ),
      )
      .join("")
  );
}
