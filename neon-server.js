const covers = require("./offer-images");
const {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} = require("node:crypto");
const { view, act, check } = require("./public/core");
const { readFileSync } = require("node:fs");
const digest = (s) => createHash("sha256").update(s).digest("hex");
const temporary = () => randomBytes(15).toString("base64url");
const matches = (a, p) =>
  a &&
  typeof p === "string" &&
  timingSafeEqual(a.hash, scryptSync(p, a.salt, 64));

async function handle(c, p, key) {
  const one = async (q, ...args) => (await c.query(q, args)).rows[0];
  const state = await one(
    "SELECT data,owner_uid FROM fb_state WHERE id=1" +
      (["read", "mailVersion"].includes(p.a) ? "" : " FOR UPDATE"),
  );
  const db = state.data;
  const token = digest(key || "");
  const session =
    key &&
    (await one(
      "SELECT uid FROM fb_sessions WHERE token=$1 AND expires>now()",
      token,
    ));
  let u = db.users[session?.uid],
    issued,
    cookie,
    dirty = false;
  if (u?.locked) u = null;
  const admin = () => !!u && u.id === state.owner_uid && !u.mustChange;
  if (u?.mustChange)
    check(
      ["changePassword", "logout", "read"].includes(p.a),
      "Hãy đổi mật khẩu trước.",
    );
  if (p.a === "mailVersion")
    return {
      body: {
        owner: u?.id,
        version: db.mail.find((m) => m.owner === u?.id)?.id || 0,
      },
    };
  async function password(uid, pass, create) {
    check(
      typeof pass === "string" && pass.trim().length >= 8 && pass.length <= 128,
      "Mật khẩu cần từ 8 đến 128 ký tự.",
    );
    const salt = randomBytes(32).toString("hex"),
      hash = scryptSync(pass, salt, 64);
    if (create)
      await c.query("INSERT INTO fb_accounts VALUES($1,$2,$3,$4)", [
        uid,
        create,
        salt,
        hash,
      ]);
    else
      await c.query("UPDATE fb_accounts SET salt=$2,hash=$3 WHERE uid=$1", [
        uid,
        salt,
        hash,
      ]);
  }
  if (["signup", "login", "adminCreate"].includes(p.a)) {
    const login = String(p.email || "")
      .trim()
      .toLowerCase();
    const create = p.a === "adminCreate";
    if (create) check(admin());
    const a = await one("SELECT * FROM fb_accounts WHERE email=$1", login);
    let target;
    if (p.a === "login") {
      check(
        matches(a, p.pass) && !db.users[a.uid].locked,
        "Sai thông tin hoặc tài khoản đã bị khóa.",
      );
      target = db.users[a.uid];
    } else {
      check(
        !a &&
          !login.endsWith("@frame.test") &&
          login.length <= 254 &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login),
        "Email đã dùng hoặc không hợp lệ.",
      );
      check(
        typeof p.name === "string" &&
          p.name.trim() &&
          p.name.trim().length <= 60,
        "Kiểm tra họ tên.",
      );
      target = {
        id: db.users.length,
        login,
        name: p.name.trim(),
        role: "Photographer",
        nickname: String(p.nickname || "").trim().slice(0, 50),
      };
      if (create) {
        issued = { login, temp: temporary() };
        target.mustChange = true;
      }
      await password(target.id, create ? issued.temp : p.pass, login);
      db.users.push(target);
      dirty = true;
    }
    if (!create) {
      u = target;
      cookie = randomBytes(32).toString("hex");
      await c.query(
        "DELETE FROM fb_sessions WHERE token=$1 OR expires<=now()",
        [token],
      );
      await c.query(
        "INSERT INTO fb_sessions VALUES($1,$2,now()+interval '8 hours')",
        [digest(cookie), u.id],
      );
    }
  } else if (p.a === "logout") {
    await c.query("DELETE FROM fb_sessions WHERE token=$1", [token]);
    u = null;
    cookie = "";
  } else if (p.a === "changePassword") {
    check(
      u &&
        matches(
          await one("SELECT * FROM fb_accounts WHERE uid=$1", u.id),
          p.current,
        ) &&
        p.current !== p.password,
      "Kiểm tra mật khẩu cũ và mới.",
    );
    await password(u.id, p.password);
    delete u.mustChange;
    await c.query("DELETE FROM fb_sessions WHERE uid=$1 AND token<>$2", [
      u.id,
      token,
    ]);
    dirty = true;
  } else if (["adminLock", "adminReset"].includes(p.a)) {
    check(admin() && Number.isInteger(p.id) && p.id !== u.id);
    const target = db.users[p.id];
    check(
      target && !/^demo[0-7]@frame\.test$/i.test(target.login),
      "Tài khoản mẫu đã bị vô hiệu hóa.",
    );
    if (p.a === "adminLock") {
      check(typeof p.locked === "boolean");
      target.locked = p.locked;
    } else {
      check(!target.locked, "Hãy mở khóa tài khoản trước.");
      issued = { login: target.login, temp: temporary() };
      await password(target.id, issued.temp);
      target.mustChange = true;
    }
    await c.query("DELETE FROM fb_sessions WHERE uid=$1", [target.id]);
    dirty = true;
  } else if (p.a !== "read") {
    check(u, "Vui lòng đăng nhập lại.");
    let image;
    if (p.a === "siteBanner" || p.a === "siteTheme")
      image = covers.updateAppearance(db, p, admin());
    else {
      const removeCover = p.a === "deleteOffer" && db.offers.find(o => o.id === +p.id)?.cover;
      act(db, u, p);
      if (removeCover) await c.query("DELETE FROM fb_covers WHERE offer_id=$1", [+p.id]);
      image = covers.takeCover(db, p);
    }
    if (image) await covers.saveCover(c, image);
    dirty = true;
  }
  if (dirty)
    await c.query("UPDATE fb_state SET data=$1 WHERE id=1", [
      JSON.stringify(db),
    ]);
  if (u?.mustChange)
    return {
      cookie,
      body: { ...view(db, null), me: { id: u.id, mustChange: true } },
    };
  const body = view(db, u);
  if (admin()) {
    body.me = { ...u, isAdmin: true };
    body.accounts = db.users.map(({ id, login, name, locked, mustChange }) => ({
      id,
      login,
      name,
      locked,
      mustChange,
      admin: id === u.id,
    }));
  }
  return { cookie, body: { ...body, issued } };
}
function server(pool) {
  const online = process.env.NODE_ENV === "production";
  return require("node:http").createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const path = req.url.split("?", 1)[0];
      if (/^\/cover\/[a-f0-9]{32}$/.test(path)) {
        const c = await pool.connect();
        try {
          const result = await c.query("SELECT image FROM fb_covers WHERE token=$1", [path.slice(7)]);
          return covers.sendCover(res, result.rows[0]);
        } finally { c.release(); }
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
            req.headers.origin ===
              (online ? "https://" : "http://") + req.headers.host),
      );
      let text = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        text += chunk;
        check(text.length < 250000);
      }
      const p = JSON.parse(text);
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const result = await handle(
          c,
          p,
          req.headers.cookie?.match(/(?:^|; )fbpg=(\w+)/)?.[1],
        );
        await c.query("COMMIT");
        if (result.cookie !== undefined)
          res.setHeader(
            "Set-Cookie",
            "fbpg=" +
              result.cookie +
              "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
              (result.cookie ? 28800 : 0) +
              (online ? "; Secure" : ""),
          );
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(result.body));
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    } catch (e) {
      res.statusCode = 400;
      res.end(
        JSON.stringify({
          error:
            e.code || e.constructor !== Error
              ? "Kiểm tra yêu cầu hoặc kết nối PostgreSQL."
              : e.message,
        }),
      );
    }
  });
}
if (require.main === module) {
  const pool = require("./migrate-neon").pool();
  pool.on("error", () => console.error("Mất kết nối PostgreSQL"));
  pool
    .query("SELECT id FROM fb_state WHERE id=1")
    .then((r) => {
      check(r.rowCount === 1);
      const port = Number(process.env.PORT || 3080);
      server(pool).listen(
        port,
        process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
        () => console.log("FrameBook PostgreSQL — port", port),
      );
    })
    .catch(() => {
      console.error("Kiểm tra kết nối và chạy migrate-neon.js --apply trước.");
      pool.end();
      process.exitCode = 1;
    });
}
module.exports = server;
