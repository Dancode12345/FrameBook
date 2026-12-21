const { randomBytes, scryptSync, timingSafeEqual } = require("node:crypto");

const temporary = () => randomBytes(15).toString("base64url");
function credentials(password) {
  const salt = randomBytes(32).toString("hex");
  return [salt, scryptSync(password, salt, 64)];
}
function matches(account, password) {
  return typeof password === "string" &&
    timingSafeEqual(account.hash, scryptSync(password, account.salt, 64));
}

function accounts(sql, check, save) {
  sql.exec("CREATE TABLE IF NOT EXISTS site_owner (id INTEGER PRIMARY KEY CHECK(id=1), uid INTEGER UNIQUE NOT NULL)");
  const owner = sql.prepare("SELECT uid FROM site_owner WHERE id=1");
  const isAdmin = user => !!user && !user.locked && owner.get()?.uid === user.id;
  const find = email => sql.prepare("SELECT * FROM accounts WHERE email=?").get(email);
  function update(db, operation) {
    const next = structuredClone(db);
    sql.exec("BEGIN IMMEDIATE");
    try {
      operation(next);
      save(next);
      sql.exec("COMMIT");
      return next;
    } catch (e) {
      sql.exec("ROLLBACK");
      throw e;
    }
  }
  function setPassword(user, password, temp) {
    const result = sql.prepare("UPDATE accounts SET salt=?,hash=? WHERE uid=?")
      .run(...credentials(password),user.id);
    check(result.changes === 1);
    if (temp) user.mustChange = true;
    else delete user.mustChange;
  }
  function create(db, email, name, password) {
    check(typeof name === "string" && name.trim() && name.trim().length <= 60,
      "Nhập họ tên từ 1 đến 60 ký tự.");
    check(typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      && !find(email), "Email không hợp lệ hoặc đã được sử dụng.");
    const id = db.users.length;
    sql.prepare("INSERT INTO accounts (email,uid,salt,hash) VALUES(?,?,?,?)")
      .run(email,id,...credentials(password));
    const user = {id,login:email,name:name.trim(),role:"Photographer",mustChange:true};
    db.users.push(user);
    return user;
  }
  function setup(db,email,name) {
    check(!owner.get(), "Đã có quản trị viên. Không thay đổi tài khoản hiện tại.");
    check(!email.endsWith("@frame.test"), "Hãy dùng email cá nhân thay cho tài khoản mẫu.");
    const existing = find(email);
    const password = existing ? null : temporary();
    update(db,next=>{
      const user = existing ? next.users[existing.uid] : create(next,email,name,password);
      check(user && !user.locked, "Tài khoản đã bị khóa.");
      sql.prepare("INSERT INTO site_owner VALUES(1,?)").run(user.id);
    });
    return password;
  }
  function manage(db, user, p, sessions, key) {
    check(user, "Vui lòng đăng nhập lại.");
    let invalidate, temp, login;
    const next = update(db, copy=>{
      if (p.a === "changePassword") {
        const acct = find(user.login);
        check(acct && matches(acct,p.current), "Mật khẩu hiện tại chưa đúng.");
        check(typeof p.password === "string" && p.password.trim().length >= 8 &&
          p.password.length <= 128 && p.password !== p.current,
          "Mật khẩu mới phải khác mật khẩu cũ và dài từ 8 đến 128 ký tự.");
        setPassword(copy.users[user.id], p.password, false);
        invalidate = user.id;
        return;
      }
      check(isAdmin(user) && !user.mustChange, "Chỉ quản trị viên được thực hiện thao tác này.");
      if (p.a === "adminCreate") {
        login = String(p.email || "").trim().toLowerCase();
        temp = temporary();
        create(copy, login, p.name, temp);
        return;
      }
      const target = copy.users[Number(p.id)];
      check(target && Number.isInteger(target.id) && target.id !== user.id && target.login,
        "Không thể thay đổi tài khoản này.");
      if (p.a === "adminLock") {
        check(typeof p.locked === "boolean");
        target.locked = p.locked;
      } else if (p.a === "adminReset") {
        check(!target.locked, "Mở khóa trước khi cấp lại mật khẩu.");
        login = target.login;
        temp = temporary();
        setPassword(target,temp,true);
      } else check(false);
      invalidate = target.id;
    });
    for (const [sessionKey,s] of sessions) {
      if (s.id === invalidate && sessionKey !== key) sessions.delete(sessionKey);
    }
    return {next,issued:temp ? {login,temp} : undefined};
  }
  function response(db,user,view) {
    if (user?.mustChange) return {...view(db,null),me:{id:user.id,mustChange:true}};
    const result = view(db,user);
    if (isAdmin(user)) {
      result.me = {...user,isAdmin:true};
      result.accounts = db.users.map(({id,name,login,locked,mustChange})=>
        ({id,name,login,locked:!!locked,mustChange:!!mustChange,admin:id===user.id}));
    }
    return result;
  }
  return {setup,manage,response,isAdmin,hasOwner:()=>!!owner.get()};
}
module.exports = accounts;
