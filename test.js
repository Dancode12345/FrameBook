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
function sessionData(d) {
  return {
    title: "Ảnh gia đình",
    date: d.jobs[0].date,
    start: "08:00",
    end: "10:00",
    customer: "Hải",
    city: "Huế",
    price: 2000000,
    deposit: 300000,
  };
}
test("Direct booking and deposit recorded once", () => {
  let [d, run] = setup(),
    p = sessionData(d);
  run(1, "manual", 0, p);
  run(1, "move", 3, { ...p, start: "09:00" });
  assert.equal(view(d, d.users[1]).jobs.find((x) => x.id === 3).paid, 300000);
  assert.equal(d.cash.length, 3);
  assert.throws(() => run(1, "move", 3, { ...p, price: 200000 }));
  assert.throws(() =>
    run(1, "move", 3, { ...p, start: "15:00", end: "16:00" }),
  );
  assert.throws(() => run(2, "move", 3, p));
  assert.throws(() => run(1, "pass", 3, { price: 100000 }));
});
test("Invalid times, invalid dates and deposit greater than total are rejected", () => {
  let [d, run] = setup(),
    p = sessionData(d);
  for (let patch of [
    { start: "11:00" },
    { date: "2026-02-30" },
    { deposit: 2000001 },
    { deposit: -1 },
  ])
    assert.throws(() => run(1, "manual", 0, { ...p, ...patch }));
  assert.equal(d.jobs.length, 2);
  assert.equal(d.cash.length, 2);
});
test("Settlement, correction and cancellation keep receivables consistent", () => {
  let [d, run] = setup(),
    p = {
      date: d.cash[0].date,
      name: "Thu tiếp",
      price: 1000000,
      job: 1,
      out: "Thu",
    };
  let paid = () => view(d, d.users[1]).jobs[0].paid;
  run(1, "cash", 0, p);
  assert.equal(paid(), 1500000);
  assert.throws(() => run(1, "cash", 0, p));
  let uid = view(d, d.users[1]).cash[0].uid;
  run(1, "cash", 0, { ...p, job: 0, out: "Chi" });
  run(1, "cash", 0, { ...p, uid, price: 500000 });
  assert.equal(paid(), 1000000);
  assert.throws(() => run(2, "void", 0, { uid }));
  run(1, "void", 0, { uid });
  assert.equal(paid(), 500000);
  assert.throws(() => run(1, "void", 0, { uid }));
});
test("Budget is isolated by owner and month", () => {
  let [d, run] = setup(),
    p = { month: "2026-12", price: 3000000 };
  run(1, "budget", 0, p);
  assert.deepEqual(view(d, d.users[2]).budgets, {});
  assert.equal(view(d, d.users[1]).budgets[p.month], p.price);
  assert.throws(() => run(0, "budget", 0, p));
  assert.throws(() => run(1, "budget", 0, { ...p, month: "bad" }));
});
