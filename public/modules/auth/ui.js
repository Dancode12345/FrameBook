function login(sign = false) {
  modal(
    `<h2>${sign ? "Tạo tài khoản" : "Chào mừng trở lại"}</h2>` +
      (demo
        ? btn("Dùng thử Photographer", "as(1)", "dark")
        : form(
            sign ? "signup" : "login",
            (sign
              ? field("Họ tên", "name") + "<p>Vai trò · Photographer</p>"
              : "") +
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
