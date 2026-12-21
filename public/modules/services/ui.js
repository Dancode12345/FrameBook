function offer(id = 0) {
  const item = id ? db.offers.find(o => o.id === id && o.owner === u.id) : {};
  if (!item) return;
  const cities = [["", "Chọn tỉnh, thành"], ...provinceOptions];
  if (item.city && !cities.some(([city]) => city === item.city))
    cities.push([esc(item.city), esc(item.city)]);
  modal(
    title(id ? "Chỉnh sửa gói dịch vụ" : "Đăng dịch vụ") +
      form(
        id ? "editOffer" : "offer",
        sel("Danh mục", "type", serviceCatalog, item.type) +
          field("Tên gói", "title", "text", item.title) +
          sel("Khu vực", "city", cities, item.city) +
          field("Số tiền (đồng)", "price", "number", item.price) +
          `<label>Nội dung gói<textarea name="info" maxlength="600" required>${esc(item.info)}</textarea></label>` +
          imageEditor("service", item.cover),
        id ? "Lưu thay đổi" : "Đăng gói",
        id,
      ),
  );
}
function changeCover(id) {
  const o = db.offers.find(o => o.id === id && o.owner === u.id);
  if (o) modal(title("Ảnh gói dịch vụ") + "<p>" + esc(o.title) + "</p>" +
    form("cover", imageEditor("service", o.cover, true), "Lưu ảnh", id));
}
function confirmDeleteOffer(id) {
  const o = db.offers.find(item => item.id === id && item.owner === u.id);
  if (!o) return;
  modal(title("Xoá dịch vụ?") +
    `<p><b>${esc(o.title)}</b>${esc(o.city)} · ${money(o.price)}</p>
     <p>Gói và ảnh minh hoạ sẽ bị xoá vĩnh viễn. Lịch đã đặt, hoá đơn và thu chi vẫn được giữ nguyên.</p>
     <div class="logout-actions">${btn("Huỷ", "pop.close()")}
     ${action("Xác nhận xoá", "deleteOffer", id, "logout-confirm")}</div>`);
  pop.querySelector(".logout-actions button").focus();
}
function servicesPage() {
  return title("Gói dịch vụ", btn("+ Tạo gói", "offer()", "dark")) +
    (db.offers.filter(o => o.owner === u.id).map(o => panel(
      `<div class="service-item">${pic(o.type,o)}<div><h3>${esc(o.title)}</h3>
      <p>${money(o.price)} · ${o.likes || 0} lượt thích</p>
      <div class="actions">${btn("Sửa gói", `offer(${o.id})`, "dark")}
      ${btn(o.cover ? "Đổi ảnh" : "Thêm ảnh", `changeCover(${o.id})`)}
      ${action(o.hidden ? "Hiện lại" : "Ẩn gói", "hide", o.id)}
      ${btn("Xoá dịch vụ", `confirmDeleteOffer(${o.id})`, "refund-button")}</div></div></div>`
    )).join("") || panel("Bạn chưa có gói dịch vụ nào."));
}
