function coverPicker(required = false) {
  return `<label>Ảnh minh hoạ hoặc ảnh sản phẩm
    <input type="file" accept="image/jpeg,image/png,image/webp" ${required ? "required" : ""} onchange="previewCover(this)">
    <small>JPG, PNG hoặc WebP · tối đa 20 MB</small>
    <img class="cover-preview" hidden alt="Xem trước ảnh gói dịch vụ">
  </label><input type="hidden" name="cover">`;
}
async function previewCover(input) {
  const form = input.form, file = input.files[0];
  const preview = form.querySelector(".cover-preview");
  const submit = form.querySelector("button:last-child");
  const data = form.elements.cover;
  const err = pop.querySelector(".err");
  preview.hidden = true;
  data.value = err.textContent = "";
  input.setCustomValidity("");
  if (!file) return;
  input.disabled = submit.disabled = true;
  let bitmap;
  try {
    if (file.size > 20 * 1024 * 1024 || !["image/jpeg","image/png","image/webp"].includes(file.type))
      throw Error();
    bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    for (const bound of [1600,1280,1024,800,640,480]) {
      const scale = Math.min(1, bound / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const src = canvas.toDataURL("image/webp", 0.82);
      if (src.startsWith("data:image/webp;") && src.length <= 220000) {
        preview.src = data.value = src;
        preview.hidden = false;
        return;
      }
    }
    throw Error();
  } catch {
    err.textContent = "Không đọc được ảnh. Hãy chọn JPG, PNG hoặc WebP dưới 20 MB.";
    input.value = "";
    input.setCustomValidity(err.textContent);
  } finally {
    bitmap?.close();
    input.disabled = submit.disabled = false;
  }
}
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
          info("Nội dung gói") + coverPicker(),
        "Đăng gói",
      ),
  );
}
function changeCover(id) {
  const o = db.offers.find(o => o.id === id && o.owner === u.id);
  if (o) modal(title("Ảnh gói dịch vụ") + "<p>" + esc(o.title) + "</p>" +
    form("cover", coverPicker(true), "Lưu ảnh", id));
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
