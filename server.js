const covers = require("./offer-images");
const { DatabaseSync } = require("node:sqlite"),
  { randomBytes, scryptSync, timingSafeEqual } = require("node:crypto"),
  { readFileSync } = require("node:fs"),
  { migrate, seed, view, act, check } = require("./public/core");
const sql = new DatabaseSync(process.env.DB_FILE || "framebook.db"),
  sessions = new Map(),
  token = () => randomBytes(32).toString("hex");
sql.exec(
  "CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY,data TEXT); CREATE TABLE IF NOT EXISTS accounts(email TEXT PRIMARY KEY,uid INTEGER,salt TEXT,hash BLOB)",
);
sql.exec(covers.schema);
function save(db) {
  sql
    .prepare("INSERT OR REPLACE INTO state VALUES(1,?)")
    .run(JSON.stringify(db));
}
function account(email, id, pass) {
  let salt = token();
  sql
    .prepare("INSERT INTO accounts VALUES(?,?,?,?)")
    .run(email, id, salt, scryptSync(pass, salt, 64));
}
let row = sql.prepare("SELECT data FROM state").get();
const stored = row && JSON.parse(row.data);
// Giữ một bản khôi phục ngay trước khi bỏ dữ liệu pass cũ.
if (stored?.jobs.some(j => ["pass","candidate","ready","previous","fee","passedBy"].some(k=>k in j))) {
  const file = process.env.DB_FILE || "framebook.db";
  if (file !== ":memory:") {
    const backup = file + ".before-pass-" + Date.now() + ".db";
    sql.prepare("VACUUM INTO ?").run(backup);
    console.log("Đã sao lưu:", backup);
  }
}
let db = stored ? migrate(stored) : seed();
if (!row) {
  sql.exec("BEGIN");
  db.users.forEach((u) =>
    account("demo" + u.id + "@frame.test", u.id, "Framebook!26"),
  );
  save(db);
  sql.exec("COMMIT");
}
for (const {uid,email} of sql.prepare("SELECT uid,email FROM accounts").all())
  if (db.users[uid]) db.users[uid].login=email;
save(db);
const access = require("./accounts")(sql,check,save);
async function configureOwner() {
  const rl = require("node:readline/promises").createInterface({input:process.stdin,output:process.stdout});
  try {
    check(!access.hasOwner(),"Đã có admin. Hãy đăng nhập bằng tài khoản quản trị hiện tại.");
    const email = (await rl.question("Email đăng nhập của bạn: ")).trim().toLowerCase();
    const user = db.users.find(x=>x.login===email);
    const name = user?.name || await rl.question("Chưa có tài khoản. Nhập họ tên để tạo mới: ");
    const answer = await rl.question("Cấp quyền admin cho "+name+" ("+email+")? [y/N] ");
    if (answer.trim().toLowerCase() !== "y") return;
    const temp = access.setup(db,email,name);
    console.log("Đã cấp quyền quản trị cho "+email);
    if (temp) console.log("Mật khẩu tạm (chỉ hiện lần này): "+temp);
    else console.log("Đăng nhập bằng mật khẩu hiện tại.");
  } catch (e) {
    console.error(e.message);
    process.exitCode=1;
  } finally {
    rl.close();
    sql.close();
  }
}
if (require.main===module && process.argv.includes("--admin")) {
  configureOwner();
} else {
const server = require("node:http").createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  try {
    const path = req.url.split("?", 1)[0];
    if (/^\/cover\/[a-f0-9]{32}$/.test(path)) {
      const row = sql.prepare("SELECT image FROM fb_covers WHERE token=?").get(path.slice(7));
      return covers.sendCover(res, row);
    }
    if (path != "/api") {
      const file = path === "/" ? "index.html" : path.slice(1),
        type = {
          html: "text/html",
          css: "text/css",
          js: "text/javascript",
          webp: "image/webp",
          woff2: "font/woff2",
        }[file.split(".").pop()];
      check(
        type &&
          (file === "modules/catalog/filters.js" ||
            /^[\w.-]+$/.test(file) ||
            /^modules\/[a-z-]+\/ui\.js$/.test(file)),
      );
      let body = readFileSync(__dirname + "/public/" + file);
      res.setHeader("Content-Type", type);
      return res.end(body);
    }
    check(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json" &&
        (!req.headers.origin ||
          req.headers.origin === "http://" + req.headers.host),
    );
    let body = "";
    req.setEncoding("utf8");
    for await (let chunk of req) {
      body += chunk;
      check(body.length < 250000);
    }
    let p = JSON.parse(body),
      key = req.headers.cookie?.match(/(?:^|; )fb=(\w+)/)?.[1],
      session = sessions.get(key),
      u = session?.exp > Date.now() ? db.users[session.id] : null;
    if (u?.locked) u = null;
    let issued;
    if (u?.mustChange) check(["read","logout","changePassword"].includes(p.a),"Hãy đổi mật khẩu trước khi tiếp tục.");
    if (p.a === "mailVersion") {
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({owner:u?.id, version:db.mail.find(m=>m.owner===u?.id)?.id||0}));
    }
    if (["adminCreate","adminReset","adminLock","changePassword"].includes(p.a)) {
      const outcome=access.manage(db,u,p,sessions,key);
      db=outcome.next;
      u=db.users[u.id];
      issued=outcome.issued;
    } else if (p.a === "logout") {
      sessions.delete(key);
      u = null;
    } else if (["login", "signup"].includes(p.a)) {
      let email = String(p.email).toLowerCase().trim(),
        pass = String(p.pass || ""),
        acct = sql.prepare("SELECT * FROM accounts WHERE email=?").get(email);
      if (p.a === "signup") {
        check(
          !acct &&
            /^\S+@\S+\.\S+$/.test(email) &&
            pass.length >= 8 &&
            (p.role === undefined || p.role === "Photographer") &&
            p.name?.trim(),
          "Email đã dùng hoặc dữ liệu không hợp lệ. Mật khẩu từ 8 ký tự.",
        );
        u = {
          id: db.users.length, login:email,
          name: p.name.trim().slice(0, 60),
          role: "Photographer",
          nickname: String(p.nickname || "").trim().slice(0, 50),
        };
        sql.exec("BEGIN");
        try {
          account(email, u.id, pass);
          save({ ...db, users: db.users.concat(u) });
          sql.exec("COMMIT");
          db.users.push(u);
        } catch (e) {
          sql.exec("ROLLBACK");
          throw e;
        }
      } else {
        check(
          acct &&
            timingSafeEqual(acct.hash, scryptSync(pass, acct.salt, 64)) &&
            !db.users[acct.uid].locked,
          "Sai tài khoản, mật khẩu hoặc tài khoản bị khóa",
        );
        u = db.users[acct.uid];
      }
      sessions.delete(key);
      key = token();
      sessions.set(key, { id: u.id, exp: Date.now() + 28800000 });
      res.setHeader(
        "Set-Cookie",
        "fb=" + key + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800",
      );
    } else if (p.a !== "read") {
      let copy = structuredClone(db);
      let image;
      if (p.a === "siteBanner" || p.a === "siteTheme")
        image = covers.updateAppearance(copy, p, access.isAdmin(u) && !u.mustChange);
      else {
        act(copy, copy.users[u?.id], p);
        image = covers.takeCover(copy, p);
      }
      if (image || p.a === "deleteOffer") {
        sql.exec("BEGIN");
        try {
          if (image) sql.prepare("INSERT OR REPLACE INTO fb_covers VALUES(?,?,?)").run(...image);
          else sql.prepare("DELETE FROM fb_covers WHERE offer_id=?").run(+p.id);
          save(copy);
          sql.exec("COMMIT");
        } catch (error) {
          sql.exec("ROLLBACK");
          throw error;
        }
      } else save(copy);
      db = copy;
      u = db.users[u.id];
    }
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({...access.response(db,u,view),issued}));
  } catch (e) {
    res.statusCode = 400;
    res.end(
      JSON.stringify({
        error: e.code ? "Không thể thực hiện yêu cầu" : e.message,
      }),
    );
  }
});
server.listen(
  process.env.PORT ||
    (process.argv.includes("--port")
      ? Number(process.argv[process.argv.indexOf("--port") + 1])
      : 3080),
  "127.0.0.1",
  () => console.log("FrameBook http://localhost:" + server.address().port),
);
module.exports = server;
}
