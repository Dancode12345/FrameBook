function login(sign = false) {
  modal(
    `<h2>${sign ? "Tạo tài khoản" : "Chào mừng trở lại"}</h2>` +
      (demo
        ? btn("Dùng thử", "as(1)", "dark")
        : form(
            sign ? "signup" : "login",
            (sign ? field("Họ tên", "name") + '<label>Biệt danh công khai<input name="nickname" maxlength="50" placeholder="Tên hiển thị trên Tìm Photo"></label>' : "") +
              field("Tên đăng nhập (email)", "email", "email") +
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

function accountsPage() {
  const people = db.accounts;
  const count = people.filter(x=>x.locked).length;
  return title("Quản lý tài khoản",btn(icon("user-plus")+" Tạo tài khoản","newMember()","dark"))+
    `<p>${people.length} tài khoản · ${people.length-count} đang mở · ${count} đã khóa</p>
    <div class="account-search"><input type="search" placeholder="Tìm tên hoặc email" aria-label="Tìm tài khoản" oninput="filterPeople(this.value)">
    ${btn(icon("refresh-cw")+" Làm mới","api({a:'read'})")}</div>
    <div id="members">${memberRows(people)}</div>`;
}
function memberRows(people) {
  return people.map(x=>`<div class="panel member-row">
    <div><b>${esc(x.name)}</b><small>${esc(x.login)}</small></div>
    <span class="member-state ${x.locked?"disabled":""}">${x.admin?"Admin · Bạn":x.locked?"Đã khóa":x.mustChange?"Chờ đổi mật khẩu":"Đang hoạt động"}</span>
    <div class="actions">${x.admin ? btn("Đổi mật khẩu","passwordDialog()") :
      (x.locked?"":btn("Cấp lại mật khẩu","memberAction("+x.id+",true)"))+
      btn(x.locked?"Mở khóa":"Khóa","memberAction("+x.id+",false)",x.locked?"dark":"refund-button")}</div>
    </div>`).join("") || empty;
}
function filterPeople(value) {
  const q = value.trim().toLocaleLowerCase("vi");
  $("#members").innerHTML = memberRows(db.accounts.filter(x=>
    (x.name+" "+x.login).toLocaleLowerCase("vi").includes(q)));
}
function newMember() {
  modal(title("Tạo tài khoản")+
    `<p>Người dùng sẽ đổi mật khẩu tạm khi đăng nhập lần đầu.</p>
    <form onsubmit="event.preventDefault();submitMember(this)">
    ${field("Họ tên","name","text","","maxlength=60")}
    ${field("Email đăng nhập","email","email","","maxlength=254")}
    <button>Tạo tài khoản</button></form>`);
}
async function submitMember(f) {
  const button=f.querySelector("button");
  if (button.disabled) return;
  button.disabled=true;
  if (!await api({a:"adminCreate",...valuesOf(f)})) button.disabled=false;
}
function memberAction(id,reset) {
  const x=db.accounts.find(person=>person.id===id);
  if (!x || x.admin) return;
  const label=reset?"Cấp lại mật khẩu":x.locked?"Mở khóa":"Khóa tài khoản";
  modal(title(label)+`<p>${esc(x.name)} · ${esc(x.login)}</p><p>${reset?
    "Mật khẩu cũ sẽ hết hiệu lực và các phiên đang mở sẽ bị đăng xuất.":
    x.locked?"Cho phép tài khoản đăng nhập lại.":"Các phiên đăng nhập sẽ bị đóng. Lịch và thu chi được giữ nguyên."}</p>
    <button id="confirm-member">Xác nhận</button>`);
  $("#confirm-member").onclick=async function(){
    this.disabled=true;
    if (!await api({a:reset?"adminReset":"adminLock",id,locked:!x.locked})) this.disabled=false;
  };
}
function showIssued({login,temp}) {
  modal(title("Thông tin đăng nhập")+
    `<p>Mật khẩu tạm chỉ hiển thị lần này. Hãy gửi riêng cho người nhận.</p>
    <label>Email<input readonly value="${esc(login)}"></label>
    <label>Mật khẩu tạm<input readonly value="${esc(temp)}" onclick="this.select()"></label>
    <div class="actions"><button id="copy-account">Sao chép thông tin</button>
    ${btn("Đã lưu","pop.close()")}</div>`);
  const copy=$("#copy-account");
  copy.onclick=async()=>{
    try {
      await navigator.clipboard.writeText("Email: "+login+"\nMật khẩu tạm: "+temp);
      copy.textContent="Đã sao chép";
    } catch {pop.querySelector(".err").textContent="Hãy chọn và sao chép thủ công.";}
  };
  function clearIssued(){
    if (pop.open && copy.isConnected) return;
    pop.removeEventListener("close",clearIssued);
    if (copy.isConnected) pop.replaceChildren();
  }
  pop.addEventListener("close",clearIssued);
}
function passwordFields() {
  return `<form onsubmit="event.preventDefault();changePassword(this)">
    ${field("Mật khẩu hiện tại","current","password","","autocomplete=current-password")}
    ${field("Mật khẩu mới","password","password","","minlength=8 maxlength=128 autocomplete=new-password")}
    ${field("Nhập lại mật khẩu mới","repeat","password","","minlength=8 maxlength=128 autocomplete=new-password")}
    <small role="alert" class="password-error"></small><button>Lưu mật khẩu</button></form>`;
}
function passwordDialog(){ modal(title("Đổi mật khẩu")+passwordFields()); }
async function changePassword(f) {
  const {current,password,repeat}=valuesOf(f);
  const error=f.querySelector(".password-error");
  if (repeat!==password) {error.textContent="Hai mật khẩu mới chưa khớp.";return;}
  f.querySelector("button").disabled=true;
  if (!await api({a:"changePassword",current,password},"desk")) {
    f.querySelector("button").disabled=false;
    error.textContent=$("#toast").textContent;
  }
}
