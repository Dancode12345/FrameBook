function login(sign = false) {
  modal(
    `<h2>${sign ? "Tạo tài khoản" : "Chào mừng trở lại"}</h2>` +
      (demo
        ? btn("Dùng thử", "as(1)", "dark")
        : form(
            sign ? "signup" : "login",
            (sign ? field("Họ tên", "name") : "") +
              field("Email", "email", "email") +
              field("Mật khẩu", "pass", "password", "", "minlength=8"),
            sign ? "Đăng ký" : "Đăng nhập",
            "",
            "desk",
          ) +
          btn(
            sign ? "Đã có tài khoản? Đăng nhập" : "Tạo tài khoản mới",
            `login(${!sign})`,
            "plain",
          )),
  );
}
function as(i) {
  api(
    { a: "login", email: "demo" + i + "@frame.test", pass: "Framebook!26" },
    "desk",
  );
}

function confirmLogout() {
  pop.innerHTML = `<h2 id="logout-title">Bạn muốn đăng xuất?</h2>
    <div class="logout-actions">
      ${btn("Huỷ", "pop.close()")}
      ${btn("Xác nhận", "api({a:'logout'},'home')", "logout-confirm")}
    </div><div class="err" role="alert"></div>`;
  pop.setAttribute("aria-labelledby", "logout-title");
  pop.addEventListener("close", () => pop.removeAttribute("aria-labelledby"), {
    once: true,
  });
  if (!pop.open) pop.showModal();
  pop.querySelector("button").focus();
}
