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
          info("Nội dung gói") + imageEditor("service"),
        "Đăng gói",
      ),
  );
}
function changeCover(id) {
  const o = db.offers.find(o => o.id === id && o.owner === u.id);
  if (o) modal(title("Ảnh gói dịch vụ") + "<p>" + esc(o.title) + "</p>" +
    form("cover", imageEditor("service", o.cover, true), "Lưu ảnh", id));
}
function servicesPage() {
  return title("Gói dịch vụ", btn("+ Tạo gói", "offer()", "dark")) +
    db.offers.filter(o => o.owner === u.id).map(o => panel(
      `<div class="service-item">${pic(o.type,o)}<div><h3>${esc(o.title)}</h3>
      <p>${money(o.price)} · ${o.likes || 0} lượt thích</p>
      <div class="actions">${btn(o.cover ? "Đổi ảnh" : "Thêm ảnh", `changeCover(${o.id})`, "dark")}
      ${action(o.hidden ? "Hiện lại" : "Ẩn gói", "hide", o.id)}</div></div></div>`
    )).join("");
}
