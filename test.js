const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { seed, view, act } = require("./public/core");
function setup() {
  let d = seed();
  return [d, (id, a, n, p = {}) => act(d, d.users[id], { ...p, a, id: n })];
}
test("Hidden private data", () => {
  let [d] = setup();
  assert.equal(view(d, d.users[1]).jobs[1].note, "");
  assert.equal(view(d, d.users[4]).cash.length, 0);
  assert(!view(d, null).jobs[0].client);
});
test("Pass with client approval", () => {
  let [d, run] = setup();
  run(1, "take", 2);
  assert.throws(() => run(0, "transfer", 2));
  run(2, "approve", 2);
  assert.throws(() => run(1, "transfer", 2));
  run(0, "transfer", 2);
  assert.equal(d.jobs[1].owner, 1);
  assert.throws(() => run(0, "transfer", 2));
});
test("Late scheduling conflict", () => {
  let [d, run] = setup();
  run(1, "take", 2);
  run(2, "approve", 2);
  run(1, "block", 0, d.jobs[1]);
  assert.throws(() => run(0, "transfer", 2), /Khung giờ/);
});
test("Double booking", () => {
  let [d, run] = setup(),
    p = { date: d.jobs[1].date, start: "08:00", end: "10:00", note: "Test" };
  run(0, "book", 1, p);
  run(1, "book", 1, p);
  run(5, "next", 3);
  assert.throws(() => run(5, "next", 4));
  assert.throws(() => run(0, "book", 1, p));
});
test("Roles and deposit", () => {
  let [d, run] = setup();
  assert.throws(() => run(0, "locked", 1, { to: 1 }));
  run(1, "cash", 0, {
    date: "2026-12-01",
    price: 100000,
    name: "test",
    job: 1,
    out: "Chi",
  });
  assert.equal(view(d, d.users[0]).jobs[0].paid, 500000);
  assert.throws(() => run(2, "cash", 0, { job: 1, price: 50000 }));
});
test("Rental and review", () => {
  let [d, run] = setup();
  run(0, "book", 6, d.jobs[1]);
  run(3, "next", 3);
  assert.throws(() => run(3, "pass", 3, { price: 200000 }));
  for (let i = 0; i < 3; i++) run(3, "next", 3);
  run(0, "review", 3, { rating: 5, info: "OK" });
  assert.equal(d.posts.length, 1);
});
test("Account registration, session and logout", async () => {
  process.env.DB_FILE = ":memory:";
  process.env.PORT = "0";
  let server = require("./server");
  await require("node:events").once(server, "listening");
  try {
    let cookie = "";
    async function call(p) {
      let r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api",
        {
          method: "POST",
          headers: { cookie, "content-type": "application/json" },
          body: JSON.stringify(p),
        },
      );
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      return r.json();
    }
    let data = {
      a: "signup",
      role: 0,
      email: "test@example.test",
      pass: "TestFrame26",
      name: "Test",
    };
    assert.equal((await call(data)).me.name, "Test");
    assert.equal((await call({ a: "read" })).me.name, "Test");
    await call({ a: "logout" });
    assert(!(await call({ a: "read" })).me);
    assert.equal((await call({ ...data, a: "login" })).me.name, "Test");
    assert(
      (await call({ ...data, role: 4, email: "admin@example.test" })).error,
    );
  } finally {
    server.close();
  }
});
