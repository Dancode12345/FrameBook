const { test } = require("node:test");
const assert = require("node:assert/strict");
const { PGlite } = require("@electric-sql/pglite");
const { DatabaseSync } = require("node:sqlite");
const { readSource, transfer } = require("./migrate-neon");
const { seed, check } = require("./public/core");
const fs = require("node:fs"),
  path = require("node:path");
test("SQLite to PostgreSQL and HTTP accounts", async (t) => {
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "fb-"));
  const file = path.join(dir, "test.db");
  const sql = new DatabaseSync(file),
    db = seed();
  sql.exec(
    "CREATE TABLE accounts(email TEXT,uid INTEGER,salt TEXT,hash BLOB); CREATE TABLE state(id INTEGER,data TEXT)",
  );
  for (const u of db.users)
    sql
      .prepare("INSERT INTO accounts VALUES(?,?,?,?)")
      .run(u.login, u.id, "test", Buffer.alloc(64));
  const pass = require("./accounts")(sql, check, (d) =>
    sql.prepare("INSERT INTO state VALUES(1,?)").run(JSON.stringify(d)),
  ).setup(db, "admin@example.org", "Admin");
  sql.close();
  const src = readSource(file);
  fs.rmSync(dir, { recursive: true });
  const pg = new PGlite();
  const c = { query: (q, args) => pg.query(q, args), release() {} };
  const server = require("./neon-server")({ connect: async () => c });
  t.after(async () => {
    server.close();
    await pg.close();
  });
  await transfer(c, src);
  await transfer(c, src, true);
  await assert.rejects(transfer(c, src, true), { code: "42P07" });
  assert.ok(src.data.users[0].locked);
  server.listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  assert.equal((await fetch(url)).status, 200);
  const shared = await fetch(url + "/?fbclid=example&utm_source=chat");
  assert.equal(shared.status, 200);
  assert.match(shared.headers.get("content-type"), /text\/html/);
  assert.equal(await shared.text(), await (await fetch(url + "/")).text());
  assert.equal((await fetch(url + "/app.js?v=2")).status, 200);
  assert.equal((await fetch(url + "/api?source=chat")).ok, false);
  function session() {
    let cookie = "";
    return async (a, p = {}) => {
      const r = await fetch(url + "/api", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ a, ...p }),
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      return r.json();
    };
  }
  const admin = session(),
    staff = session();
  assert.ok(
    (await admin("login", { email: "admin@example.org", pass })).me.mustChange,
  );
  assert.ok(
    (await admin("changePassword", { current: pass, password: "NewOwnerPass" }))
      .me.isAdmin,
  );
  const member = await staff("signup", {
    email: "staff@example.org",
    name: "Staff", nickname: "Nắng",
    pass: "staff-password",
  });
  assert.ok(member.me);
  assert.equal(member.me.nickname, "Nắng");
  const image = fs.readFileSync(path.join(__dirname,"public/sample-3.webp"));
  const cover = "data:image/webp;base64," + image.toString("base64");
  const theme = {brand:"#102433", accent:"#563578", paper:"#eeeeee"};
  assert.ok((await staff("siteBanner",{slot:1,cover,isAdmin:true})).error);
  assert.ok((await staff("siteTheme",theme)).error);
  await admin("siteTheme",theme);
  const banner = (await admin("siteBanner",{slot:1,cover})).appearance.banners[1];
  assert.deepEqual(Buffer.from(await (await fetch(url + banner)).arrayBuffer()),image);
  assert.deepEqual((await session()("read")).appearance.theme,theme);
  await admin("siteTheme",{reset:true});
  assert.equal((await session()("read")).appearance.theme,undefined);
  const service = (await staff("offer", {
    type: 2, title: "Kỷ yếu", city: "Huế", price: 900000, info: "Ảnh lớp", cover,
  })).offers.find(o => o.owner === member.me.id);
  assert.match(service.cover, /^\/cover\//);
  assert.deepEqual(Buffer.from(await (await fetch(url + service.cover)).arrayBuffer()), image);
  await admin("likeOffer", {id: service.id, liked:true});
  const edit = {id:service.id, title:"Chân dung", info:"Ảnh mới", city:"Hà Nội", type:1, price:1250000};
  assert.ok((await admin("editOffer",edit)).error);
  const same = (await staff("editOffer",edit)).offers.find(o => o.id === edit.id);
  assert.equal(same.cover,service.cover);
  assert.equal(same.price,1250000);
  await staff("editOffer", {...edit, cover});
  const published = (await session()("read")).offers.find(o => o.id === service.id);
  assert.equal(published.likes, 1);
  assert.equal((await session()("read")).appearance.banners[1],banner);
  assert.equal((await fetch(url+banner)).status,200);
  assert.notEqual(published.cover, service.cover);
  assert.equal((await fetch(url + service.cover)).status,404);
  assert.ok((await admin("deleteOffer", {id: service.id})).error);
  assert.equal((await fetch(url + published.cover)).status,200);
  assert.ok(!(await staff("deleteOffer", {id: service.id})).error);
  assert.equal((await fetch(url + published.cover)).status,404);
  assert.equal((await fetch(url + banner)).status,200);
  const job = await staff("manual", {
    title: "Ảnh gia đình",
    date: db.jobs[0].date,
    start: "08:00",
    end: "10:00",
    customer: "Hải",
    phone: "0901234567",
    city: "Huế",
    price: 2000000,
    deposit: 300000,
    depositReceived: true,
  });
  assert.ok(job.jobs.some((j) => j.manual));
  const saved = await staff("read");
  assert.ok(saved.cash.some((x) => x.price === 300000));
  assert.ok(!(await admin("read")).jobs.some((j) => j.customer === "Hải"));
  assert.ok((await staff("adminCreate", {})).error);
  assert.ok(
    (
      await admin("adminCreate", {
        name: "Photographer",
        email: "photo@example.org",
      })
    ).issued.temp,
  );
  await admin("adminLock", { id: member.me.id, locked: true });
  assert.ok(!(await staff("read")).me);
});
