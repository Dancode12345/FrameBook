// VietQR QRIBFTTA. Dữ liệu mã được tạo tại máy người dùng.
function transferPayload(account, amount, id) {
  if (
    !/^\d{4,19}$/.test(account) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !Number.isSafeInteger(id)
  )
    throw Error("Thông tin nhận tiền chưa hợp lệ");
  const tag = (key, value) =>
    key + String(value.length).padStart(2, "0") + value;
  const bank = tag("00", "970422") + tag("01", account);
  const merchant =
    tag("00", "A000000727") + tag("01", bank) + tag("02", "QRIBFTTA");
  const raw =
    "000201010212" +
    tag("38", merchant) +
    "5303704" +
    tag("54", String(amount)) +
    "5802VN" +
    tag("62", tag("08", "COC FB" + id)) +
    "6304";
  let crc = 0xffff;
  for (const char of raw) {
    crc ^= char.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++)
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 65535;
  }
  return raw + crc.toString(16).padStart(4, "0").toUpperCase();
}
function payoutForm(id = 0) {
  modal(
    title("Tài khoản nhận cọc") +
      `<p>MB Bank · Kiểm tra số tài khoản trước khi gửi mã QR cho khách.</p>
  <form>${
    field("Chủ tài khoản", "holder", "text", u.payout?.holder, "maxlength=70") +
    field(
      "Số tài khoản MB Bank",
      "account",
      "text",
      u.payout?.account,
      'inputmode="numeric" pattern="[0-9]{4,19}"',
    )
  }
  <button>Lưu tài khoản</button></form>`,
  );
  const f = pop.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    if ((await api({ a: "payout", ...valuesOf(f) })) && id) invoice(id);
  };
}
function depositLeft(j) {
  if (j.status <= 0 || j.status === 4) return 0;
  return Math.max(0, Math.min(j.price, j.depositDue || 0) - j.paid);
}
function invoiceCanvas(j, bank) {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  const due = depositLeft(j);
  const qr = due && bank ? new InvoiceQR(-1, 0) : null;
  if (qr) {
    qr.addData(transferPayload(bank.account, due, j.id));
    qr.make();
  }
  const lines = [
    ["Khách hàng", j.manual ? j.customer : db.users[j.client]?.name],
    ["Điện thoại", j.phone || "Chưa cung cấp"],
    ["Nhiếp ảnh gia", u.name],
    ["Nội dung", j.title],
    ["Thời gian", fmt(j.date) + "  ·  " + j.start + " – " + j.end],
    ["Địa điểm", j.city || "Chưa xác định"],
    [
      "Trạng thái",
      j.status < 0
        ? "Đã huỷ"
        : j.status === 0
          ? "Chờ xác nhận"
          : paymentLabels[paymentState(j)],
    ],
    ["Giá dịch vụ", money(j.price)],
    ["Cọc thoả thuận", money(j.depositDue || (j.paid < j.price ? j.paid : 0))],
    ["Đã thu", money(j.paid)],
    ["Còn thanh toán", money(j.status < 0 ? 0 : Math.max(0, j.price - j.paid))],
  ];
  const ink = "#173b32",
    muted = "#5b6b65";
  const font = "28px Be, Arial, sans-serif";
  function wrap(text, max) {
    g.font = font;
    let rows = [],
      line = "";
    for (const part of String(text).split(/\s+/)) {
      if (g.measureText(line + " " + part).width > max && line) {
        rows.push(line);
        line = "";
      }
      for (const ch of (line ? " " : "") + part) {
        if (g.measureText(line + ch).width > max) {
          rows.push(line);
          line = "";
        }
        line += ch;
      }
    }
    return [...rows, line];
  }
  const rows = lines.map(([label, value]) => [label, wrap(value, 630)]);
  const holder = bank ? wrap(bank.holder, 440) : [];
  const footer = qr ? Math.max(490, 300 + holder.length * 38) : 150;
  canvas.width = 1000;
  canvas.height =
    230 + rows.reduce((n, [, r]) => n + 30 + r.length * 39, 0) + footer;
  canvas.setAttribute(
    "aria-label",
    "Hoá đơn job " + j.id + " · " + j.title + " · Cọc cần chuyển " + money(due),
  );
  function textAt(value, x, y, style = font, color = ink) {
    g.fillStyle = color;
    g.font = style;
    g.fillText(value, x, y);
  }
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = ink;
  g.fillRect(0, 0, 1000, 180);
  textAt("FrameBook", 52, 77, "bold 52px Georgia", "#f8e1ba");
  textAt("HOÁ ĐƠN DỊCH VỤ CHỤP ẢNH", 52, 137, "600 28px Be", "#fff");
  textAt("#FB" + j.id, 720, 77, "600 32px Be", "#fff");
  textAt(fmt(day()), 720, 137, font, "#fff");
  let y = 204;
  for (const [label, values] of rows) {
    textAt(label, 52, y + 39, "26px Be", muted);
    values.forEach((value, i) => textAt(value, 318, y + 39 + i * 39));
    y += 30 + values.length * 39;
    g.fillStyle = "#e5ebe7";
    g.fillRect(52, y, 896, 2);
  }
  y += 26;
  g.fillStyle = "#edf4ef";
  g.fillRect(0, y, 1000, footer);
  textAt("Tiền cọc cần chuyển", 52, y + 53, "26px Be", muted);
  textAt(money(due), 52, y + 111, "600 42px Be");
  if (qr) {
    textAt("MB Bank", 52, y + 182, "600 30px Be");
    textAt(bank.account, 52, y + 228);
    holder.forEach((line, i) => textAt(line, 52, y + 278 + i * 38));
    textAt(
      "Nội dung: COC FB" + j.id,
      52,
      y + 306 + holder.length * 38,
      "24px Be",
      muted,
    );
    const n = qr.getModuleCount(),
      unit = Math.floor(430 / (n + 8)),
      size = (n + 8) * unit,
      x = 530,
      top = y + 28;
    g.fillStyle = "#fff";
    g.fillRect(x, top, size, size);
    g.fillStyle = "#000";
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++)
        if (qr.isDark(a, b))
          g.fillRect(x + (4 + b) * unit, top + (4 + a) * unit, unit, unit);
  }
  return canvas;
}
async function invoice(id) {
  const j = job(id);
  if (!j || j.owner !== u.id) return;
  const due = depositLeft(j);
  if (due && !u.payout) return payoutForm(id);
  await Promise.all([
    document.fonts.load("28px Be", "Hoá đơn"),
    document.fonts.load("600 32px Be", "Số tiền"),
  ]);
  const canvas = invoiceCanvas(j, u.payout);
  const png = new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error("PNG"))), "image/png"),
  );
  modal(`<h2>Thông tin job #${id}</h2><div class="bill-tools">
 <button id="copy-bill">Sao chép</button><button class="soft" id="save-bill">Tải ảnh</button>
 ${btn("In / PDF", "window.print()")}</div>
 <small id="bill-feedback" role="status">${due ? "Kiểm tra tài khoản và số tiền trước khi gửi." : "Không có khoản cọc cần chuyển."}</small>
 <div id="receipt"></div>
 ${btn("Tài khoản nhận cọc", `payoutForm(${id})`)}`);
  $("#receipt").append(canvas);
  const feedback = $("#bill-feedback");
  $("#copy-bill").onclick = async () => {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": await png }),
      ]);
      feedback.textContent =
        "Đã sao chép ảnh hoá đơn. Dán vào tin nhắn bằng Ctrl + V.";
    } catch {
      feedback.textContent =
        "Trình duyệt chặn sao chép ảnh. Chọn Tải ảnh để gửi cho khách.";
    }
  };
  $("#save-bill").onclick = async () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await png);
    link.download = "FrameBook-FB" + id + ".png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
}
