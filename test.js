const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { seed, view, act } = require("./public/core");
function setup() {
  let d = seed();
  return [d, (id, a, n, p = {}) => act(d, d.users[id], { ...p, a, id: n })];
}
test("Hidden private data", () => {
  let [d] = setup();
  assert.equal(view(d, d.users[1]).jobs[1].note, undefined);
  assert.equal(view(d, d.users[4]).cash.length, 0);
  assert(!view(d, null).jobs[0].client);
});
const invite = {account:"demo1@frame.test",employee:"Duy Đan",phone:"0901234567"};
test("Direct invitations stay private and require the correct account", () => {
  const [d,run]=setup();
  run(2,"pass",2,invite);
  const key=d.jobs[1].invite.key;
  assert.equal(view(d,d.users[3]).mail.length,0);
  assert.equal(view(d,d.users[1]).mail[0].invitation.key,key);
  assert.throws(()=>run(3,"accept",2,{key}));
  assert.throws(()=>run(2,"pass",2,invite));
  run(1,"accept",2,{key});
  assert.equal(d.jobs[1].owner,1);
  assert.throws(()=>run(1,"accept",2,{key}));
});
test("A new overlapping slot does not block acceptance", () => {
  const [d,run]=setup();
  run(2,"pass",2,invite);
  run(1,"block",0,d.jobs[1]);
  run(1,"accept",2,{key:d.jobs[1].invite.key});
  assert.equal(d.jobs[1].owner,1);
});
test("Concurrent bookings can be requested and confirmed", () => {
  let [d, run] = setup(),
    p = { date: d.jobs[1].date, start: "08:00", end: "10:00", note: "Test" };
  run(0, "book", 1, p);
  run(1, "book", 1, p);
  run(5, "next", 3);
  run(5, "next", 4);
  run(0, "book", 1, p);
  assert.deepEqual(d.jobs.slice(2).map(j=>j.status),[1,1,0]);
});
test("Roles and deposit", () => {
  let [d, run] = setup();
  assert.throws(() => run(0, "locked", 1, { to: 1 }));
  run(1, "cash", 0, {
    date: d.cash[0].date,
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
  assert.equal(d.reviews.length, 1);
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

      email: "test@example.test",
      pass: "TestFrame26",
      name: "Test",
    };
    assert.equal((await call(data)).me.role, "Photographer");
    assert.equal((await call({ a: "read" })).me.name, "Test");
    await call({ a: "logout" });
    assert(!(await call({ a: "read" })).me);
    assert.equal((await call({ ...data, a: "login" })).me.name, "Test");
    assert(
      (await call({ ...data, role: 4, email: "admin@example.test" })).error,
    );
    const senderCookie=cookie;
    const input=sessionData(seed());
    const created=await call({a:"manual",...input});
    const id=created.jobs.find(j=>j.manual).id;
    const sent=await call({a:"pass",id,...invite,account:"worker@example.test"});
    assert(sent.error);
    cookie="";
    await call({...data,email:"worker@example.test",name:"Worker"});
    const employeeCookie=cookie;
    cookie=senderCookie;
    await call({a:"pass",id,...invite,account:"worker@example.test"});
    cookie=employeeCookie;
    const {version}=await call({a:"mailVersion"});
    const mail=(await call({a:"readMail",id:version})).mail[0];
    assert.equal(mail.read,true);
    assert.equal(mail.city,input.city);
    assert.equal(mail.invitation.fee,1700000);
    const accepted=await call({a:"accept",id,key:version});
    assert(accepted.jobs.some(j=>j.id===id && j.handoff));
    const done=await call({a:"settle",id,state:"complete"});
    assert.equal(done.cash[0].price,1700000);
    cookie=senderCookie;
    const state=await call({a:"read"});
    assert.equal(state.passed[0].status,4);
    assert.equal(state.cash[0].price,300000);
    assert.equal(state.mail[0].text,"Hoàn thành");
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
    phone: "0901234567",
    city: "Huế",
    price: 2000000,
    deposit: 300000,
    depositReceived: true,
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
  run(1, "move", 3, { ...p, start: "15:00", end: "16:00" });
  assert.equal(d.jobs[2].start,"15:00");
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
  run(0, "budget", 0, { ...p, price: 1 });
  assert.equal(view(d, d.users[1]).budgets[p.month], p.price);
  assert.throws(() => run(1, "budget", 0, { ...p, month: "bad" }));
});
test("Legacy accounts keep bookings and reviews without admin access", () => {
  const d = seed(),
    { migrate } = require("./public/core");
  delete d.reviews;
  d.posts = [{ name: "Post" }, { name: "Review", pro: 1 }];
  d.users.forEach((u, i) => (u.role = i % 5));
  const before = structuredClone([d.jobs, d.cash, d.tasks, d.msgs]);
  migrate(d);
  migrate(d);
  assert(d.users.every((u) => u.role === "Photographer"));
  const data = view(d, d.users[4]);
  assert(!("posts" in data));
  assert.equal(data.reviews.length, 1);
  assert.equal(data.jobs[0].note, undefined);
  assert.deepEqual([d.jobs, d.cash, d.tasks, d.msgs], before);
  for (const a of ["post", "remove", "locked", "verified"])
    assert.throws(() => act(d, d.users[4], { a, to: 2, id: 0 }));
});
test("Photographers manage their own services, tasks and conversations", () => {
  const [d, run] = setup();
  run(0, "offer", 0, {
    title: "Ảnh",
    type: 1,
    city: "Huế",
    price: 500000,
    info: "Chân dung",
  });
  const id = d.offers.at(-1).id;
  assert.throws(() => run(4, "hide", id));
  run(0, "hide", id);
  assert(!view(d, d.users[4]).offers.some((o) => o.id === id));
  run(0, "task", 0, {
    name: "Chỉnh ảnh",
    time: "08:30",
    place: "Studio",
    date: d.jobs[0].date,
  });
  run(0, "done", 0);
  assert.equal(view(d, d.users[0]).tasks[0].done, true);
  run(0, "msg", 0, { to: 1, info: "Hẹn gặp" });
  assert.equal(view(d, d.users[1]).msgs.length, 1);
  assert.equal(view(d, d.users[4]).msgs.length, 0);
});
const catalog = require("./public/modules/catalog/filters");
test("63 provinces in 2024 and legacy locations", () => {
  assert.equal(new Set(catalog.provinces).size, 63);
  for (const name of catalog.provinces)
    assert.equal(catalog.provinceOf(name), name);
  for (const [city, region] of [
    ["Huế", "Thừa Thiên Huế"],
    ["Nha Trang", "Khánh Hòa"],
    ["Hội An", "Quảng Nam"],
    ["TP.HCM", "TP. Hồ Chí Minh"],
  ])
    assert.equal(catalog.provinceOf(city), region);
});
test("Budget thresholds do not overlap", () => {
  for (const [price, key] of [
    [499999, ""],
    [500000, "500"],
    [799999, "500"],
    [800000, "800"],
    [1199999, "800"],
    [1200000, "1200"],
    [1499999, "1200"],
    [1500000, "1500"],
    [2000000, "1500"],
    [2000001, "over"],
  ]) {
    assert.deepEqual(
      catalog.budgets.filter(([, , ok]) => ok(price)).map(([id]) => id),
      key ? [key] : [],
    );
  }
});
test("All 12 services can be created and filtered independently from rentals", () => {
  const [db, run] = setup();
  assert.equal(new Set(catalog.photoServices.map(([id]) => id)).size, 12);
  for (const [type, title] of catalog.photoServices) {
    run(1, "offer", 0, {
      type,
      title,
      city: "Khánh Hòa",
      price: 800000,
      info: "Gói chụp",
    });
    const filter = { type: String(type), city: "Khánh Hòa", price: "800" };
    assert.deepEqual(
      db.offers.filter((o) => catalog.matchesPhoto(o, filter)),
      [db.offers.at(-1)],
    );
  }
  assert(!catalog.matchesPhoto({ type: 5 }, {}));
  assert(!catalog.matchesPhoto({ type: 1, hidden: true }, {}));
});
test("Deposit percentages use the server price and do not imply payment", () => {
  for (const rate of [10, 20, 30]) {
    const [d, run] = setup(),
      p = {
        ...sessionData(d),
        depositRate: rate,
        deposit: 1,
        depositReceived: false,
      };
    const count = d.cash.length;
    run(1, "manual", 0, p);
    const saved = d.jobs.at(-1);
    assert.equal(saved.depositDue, rate * 20000);
    assert.equal(saved.phone, p.phone);
    assert.equal(d.cash.length, count);
    assert.equal(view(d, d.users[2]).jobs.at(-1).phone, undefined);
    run(1, "manual", 0, p);
    assert.notEqual(saved.id, d.jobs.at(-1).id);
    assert.equal(d.cash.length, count);
    run(1, "move", saved.id, { ...p, price: 1000000 });
    assert.equal(saved.depositDue, rate * 10000);
  }
});
test("Paid deposits, invalid rates and invalid phones", () => {
  const [d, run] = setup(),
    p = { ...sessionData(d), depositRate: 20, deposit: 1 };
  for (const invalid of [
    { depositRate: 15 },
    { phone: "123" },
    { phone: "" },
    { phone: "abc123456789" },
  ])
    assert.throws(() => run(1, "manual", 0, { ...p, ...invalid }));
  run(1, "manual", 0, p);
  assert.equal(d.cash[0].price, 400000);
  assert.equal(d.cash.length, 3);
  run(1, "manual", 0, p);
  assert.notEqual(d.cash[0].job, d.cash[1].job);
  assert.equal(d.cash.length, 4);
});
test("Tasks validate dates, times, content and locations", () => {
  const [d, run] = setup(),
    p = {
      date: "2027-01-10",
      time: "13:30",
      place: "Hội An",
      name: "Giao ảnh",
    };
  for (const invalid of [
    { date: "2027-02-29" },
    { time: "24:01" },
    { name: " " },
    { place: "" },
  ])
    assert.throws(() => run(1, "task", 0, { ...p, ...invalid }));
  run(1, "task", 0, p);
  assert.equal(d.tasks[0].time, p.time);
  assert.equal(d.tasks[0].place, p.place);
  assert.equal(view(d, d.users[2]).tasks.length, 0);
});

test("Deposit, balance and refund are applied once, expenses survive cancellation", () => {
  const [d, run] = setup(),
    job = 3;
  run(1, "manual", 0, {
    ...sessionData(d),
    price: 1500000,
    depositRate: 20,
    depositReceived: false,
  });
  const rows = () => d.cash.filter((c) => c.job === job && !c.void);
  const net = () => rows().reduce((total, c) => total + c.price, 0);
  const settle = (state) => run(1, "settle", job, { state });
  assert.equal(net(), 0);
  settle("deposit");
  settle("deposit");
  assert.equal(net(), 300000);
  assert.throws(() => run(1, "cancel", job, { expected: 0 }));
  settle("complete");
  settle("complete");
  assert.deepEqual(
    rows().map((c) => c.price),
    [1200000, 300000],
  );
  run(1, "cash", 0, {
    job,
    name: "Thuê đèn",
    price: 154000,
    out: "Chi",
    date: d.cash[0].date,
  });
  assert.equal(net(), 1346000);
  run(1, "cancel", job, { expected: 1500000 });
  assert.equal(net(), -154000);
  assert.equal(view(d, d.users[1]).jobs.find((j) => j.id === job).paid, 0);
  assert.throws(() => run(1, "cancel", job, { expected: 0 }));
  assert.throws(() => settle("complete"));
  assert.throws(() => run(1, "void", 0, { uid: d.cash.length }));
});
test("Deposit-only refund and owner checks", () => {
  const [d, run] = setup();
  run(1, "manual", 0, sessionData(d));
  assert.throws(() => run(2, "settle", 3, { state: "complete" }));
  assert.throws(() => run(2, "cancel", 3, { expected: 300000 }));
  run(1, "settle", 3, { state: "deposit" });
  run(1, "cancel", 3, { expected: 300000 });
  assert.deepEqual(
    d.cash.filter((c) => c.job === 3).map((c) => c.price),
    [-300000, 300000],
  );
});
test("Direct completion and correcting an incorrect status keep the net paid amount", () => {
  const [d, run] = setup();
  run(1, "manual", 0, { ...sessionData(d), depositReceived: false });
  const paid = () => view(d, d.users[1]).jobs.find((j) => j.id === 3).paid;
  for (const [state, value] of [
    ["complete", 2000000],
    ["deposit", 300000],
    ["unpaid", 0],
    ["deposit", 300000],
    ["complete", 2000000],
  ]) {
    run(1, "settle", 3, { state });
    assert.equal(paid(), value);
  }
  assert.throws(() => run(1, "settle", 3, { state: "other" }));
});
test("Payout settings are private to the authenticated photographer", () => {
  const [d, run] = setup();
  run(1, "payout", 0, { account: "00123456789", holder: "TEST PERSON" });
  assert.equal(view(d, d.users[1]).me.payout.account, "00123456789");
  for (const actor of [null, d.users[0], d.users[2]])
    assert(!JSON.stringify(view(d, actor)).includes("00123456789"));
  assert.throws(() => run(1, "payout", 0, { account: "123x", holder: "TEST" }));
});
test("Decline, revoke and old invitation replay", () => {
  const [d,run]=setup();
  run(2,"pass",2,invite);
  const first=d.jobs[1].invite.key;
  run(1,"decline",2,{key:first});
  run(2,"pass",2,invite);
  assert.throws(()=>run(1,"accept",2,{key:first}));
  run(2,"withdraw",2,{key:d.jobs[1].invite.key});
  assert.equal(view(d,d.users[2]).passedCount,0);
});
for (const depositReceived of [true,false]) test("Commission once, wages once, paid="+depositReceived,()=>{
  const [d,run]=setup();
  run(1,"manual",0,{...sessionData(d),depositReceived});
  run(1,"pass",3,{...invite,account:"demo3@frame.test"});
  const j=d.jobs[2], key=j.invite.key;
  assert.throws(()=>run(1,"settle",3,{state:"complete"}));
  run(3,"accept",3,{key});
  const balance=id=>view(d,d.users[id]).cash.filter(c=>c.job===3).reduce((n,c)=>n+c.price,0);
  assert.equal(view(d,d.users[1]).passedCount,1);
  assert(!view(d,d.users[1]).jobs.some(x=>x.id===3));
  assert.equal(balance(1),300000);
  assert.equal(balance(3),0);
  assert.equal(j.handoff.fee,1700000);
  assert.throws(()=>run(3,"cancel",3));
  assert.throws(()=>run(1,"settle",3,{state:"complete"}));
  run(3,"settle",3,{state:"complete"});
  assert.equal(balance(3),1700000);
  assert.equal(balance(1),300000);
  assert.equal(view(d,d.users[1]).mail[0].text,"Hoàn thành");
  assert.throws(()=>run(3,"settle",3,{state:"complete"}));
});
test("Pass migration preserves jobs, money and new requests",()=>{
  const [d,run]=setup(), {migrate}=require("./public/core");
  Object.assign(d.jobs[0],{pass:42,ready:true,candidate:5});
  run(2,"pass",2,invite);
  migrate(d);migrate(d);
  assert.equal(d.jobs[0].pass,undefined);
  assert.equal(d.jobs[1].invite.to,1);
  assert.equal(d.cash.length,2);
});
test("Invoice requests only outstanding deposits and uses a valid transfer checksum", () => {
  const { depositLeft, transferPayload } = require("node:vm").runInNewContext(
    require("node:fs").readFileSync(
      __dirname + "/public/modules/invoice/ui.js",
      "utf8",
    ) + "\n;({depositLeft,transferPayload})",
  );
  const j = { price: 1500000, depositDue: 300000, paid: 100000, status: 1 };
  assert.equal(depositLeft(j), 200000);
  for (const status of [-1, 0, 4])
    assert.equal(depositLeft({ ...j, status }), 0);
  assert.equal(depositLeft({ ...j, paid: 300000 }), 0);
  const payload = transferPayload("000012345", 200000, 8);
  assert(payload.includes("5406200000"));
  assert(payload.includes("COC FB8"));
  assert.throws(() => transferPayload("000012345", 0, 8));
  let crc = 65535;
  for (const c of payload.slice(0, -4))
    for (let mask = 128; mask; mask >>= 1) {
      const bit = Boolean(crc & 32768) !== Boolean(c.charCodeAt(0) & mask);
      crc = (crc << 1) & 65535;
      if (bit) crc ^= 4129;
    }
  assert.equal(crc, parseInt(payload.slice(-4), 16));
});
test("Overview uses shoot dates, payment dates and job-only lifetime receipts", () => {
  const totals = require("node:vm").runInNewContext(
    require("node:fs").readFileSync(
      __dirname + "/public/modules/dashboard/ui.js",
      "utf8",
    ) + "\n;dashboardTotals",
  );
  const jobs = [{ date: "2027-01-02" }, { date: "2026-12-22" }];
  const cash = [
    { job: 1, date: "2026-12-30", price: 300000 },
    { job: 1, date: "2027-01-02", price: 1200000 },
    { job: 1, date: "2027-01-02", price: -154000 },
    { job: 0, date: "2027-01-03", price: 50000 },
    { job: 3, date: "2026-12-28", price: 250000 },
    { job: 3, date: "2027-01-05", price: -250000, refund: true },
    { job: 1, date: "2027-01-06", price: 10000, void: true },
  ];
  const result = totals(jobs, cash, 3, "2027-01");
  assert.equal(result.monthlyJobs, 1);
  assert.equal(result.monthlyIncome, 1000000);
  assert.equal(result.lifetimeJobs, 5);
  assert.equal(result.lifetimeIncome, 1500000);
});
test("KPI and profiles stay separate from budgets and login details",()=>{
  const [d,run]=setup();
  run(1,"goal",0,{month:"2026-12",price:5000000});
  run(1,"profile",0,{nickname:"Đan",bio:"Kỷ yếu"});
  assert.equal(view(d,d.users[1]).goals["2026-12"],5000000);
  assert.deepEqual(view(d,d.users[2]).goals,{});
  assert.equal(view(d,null).users[1].nickname,"Đan");
  assert.equal(view(d,null).users[1].login,undefined);
  assert.throws(()=>run(1,"profile",0,{avatar:"javascript:void(0)"}));
});

test("Identical and partial overlaps keep separate jobs, deposits and handoffs", () => {
  const [d, run] = setup();
  const p = sessionData(d);
  run(1, "manual", 0, p);
  run(1, "manual", 0, {...p, customer:"Ngân"});
  run(1, "manual", 0, {...p, start:"09:30", end:"11:00"});
  run(3, "manual", 0, p);
  run(1, "pass", 4, {...invite, account:"demo3@frame.test"});
  run(3, "accept", 4, {key:d.jobs[3].invite.key});
  assert.deepEqual(d.jobs.slice(2).map(j=>j.owner),[1,3,1,3]);
  assert.equal(d.cash.filter(c=>c.job===4).length,1);
  assert.equal(d.jobs[3].customer,"Ngân");
  run(1,"settle",3,{state:"complete"});
  run(1,"settle",3,{state:"deposit"});
  assert.equal(d.jobs[2].status,1);
});

test("Actual deposit replaces the collection target and only books the difference", () => {
  const [d,run]=setup();
  run(1,"manual",0,{...sessionData(d),depositReceived:false});
  const settle = actualDeposit => run(1,"settle",3,{state:"deposit",actualDeposit});
  const rows = () => d.cash.filter(x=>x.job===3);
  for (const invalid of [0,-1,null,1.5,2000001,"100000"]) assert.throws(()=>settle(invalid));
  assert.equal(rows().length,0);
  settle(200000);
  settle(200000);
  assert.deepEqual(rows().map(c=>c.price),[200000]);
  settle(500000);
  assert.deepEqual(rows().map(c=>c.price),[300000,200000]);
  settle(400000);
  assert.equal(rows()[0].refund,true);
  assert.equal(rows()[0].price,-100000);
  run(1,"settle",3,{state:"complete"});
  assert.equal(rows()[0].price,1600000);
  assert.equal(rows().reduce((n,c)=>n+c.price,0),2000000);
});
test("Hand-off uses actual receipts even when less than the original quote",()=>{
  const [d,run]=setup();
  run(1,"manual",0,{...sessionData(d),depositReceived:false});
  run(1,"settle",3,{state:"deposit",actualDeposit:150000});
  run(1,"pass",3,{...invite,account:"demo3@frame.test"});
  run(3,"accept",3,{key:d.jobs[2].invite.key});
  assert.equal(d.jobs[2].handoff.fee,1850000);
  assert.deepEqual(d.cash.filter(c=>c.job===3).map(c=>c.price),[150000]);
});

test("Admin setup, temporary passwords, access control and revocation", {timeout:15000}, async t=>{
  const {spawn}=require("node:child_process"), fs=require("node:fs"), path=require("node:path");
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"fb-admin-"));
  const env={...process.env,DB_FILE:path.join(dir,"test.db"),PORT:"0"};
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const cli=spawn(process.execPath,["server.js","--admin"],{env,cwd:__dirname});
  const email="owner@example.org";
  let output="";
  cli.stdout.setEncoding("utf8").on("data",s=>{
    output+=s;
    if(s.includes("Email đăng nhập")) cli.stdin.write(email+"\n");
    if(s.includes("Nhập họ tên")) cli.stdin.write("Owner\n");
    if(s.includes("[y/N]")) cli.stdin.write("y\n");
  });
  assert.equal((await require("node:events").once(cli,"close"))[0],0);
  const pass=output.match(/lần này\): (\S+)/)[1];
  const app=spawn(process.execPath,["server.js"],{env,cwd:__dirname});
  try {
    const [line]=await require("node:events").once(app.stdout,"data");
    const url="http://127.0.0.1:"+String(line).match(/localhost:(\d+)/)[1]+"/api";
    function client(){
      let cookie="";
      return async(a,p={})=>{
        const r=await fetch(url,{method:"POST",headers:{cookie,"content-type":"application/json"},body:JSON.stringify({a,...p})});
        cookie=r.headers.get("set-cookie")?.split(";")[0]||cookie;
        return r.json();
      };
    }
    const owner=client(), member=client();
    assert.equal((await owner("login",{email,pass})).me.mustChange,true);
    const data={name:"Member",email:"member@example.org"};
    assert.ok((await owner("adminCreate",data)).error);
    const first=await owner("changePassword",{current:pass,password:"new-pass-123"});
    assert.ok(first.me.isAdmin);
    assert.ok((await owner("adminLock",{id:first.me.id,locked:true})).error);
    const created=await owner("adminCreate",data);
    assert.ok((await owner("adminCreate",data)).error);
    const current=created.issued.temp;
    const pending=await member("login",{email:data.email,pass:current});
    const id=pending.me.id;
    assert.ok(pending.me.mustChange);
    assert.ok((await member("changePassword",{current:"wrong",password:"new-pass-123"})).error);
    assert.ok((await member("changePassword",{current,password:"new-pass-123"})).me);
    assert.equal((await member("read")).accounts,undefined);
    const colors = {brand:"#143258",accent:"#AF3311",paper:"#eef1fa"};
    assert.ok((await member("siteTheme", {...colors, isAdmin:true})).error);
    assert.ok((await owner("siteTheme", {...colors, paper:"invalid"})).error);
    await owner("siteTheme", colors);
    assert.deepEqual((await client()("read")).appearance.theme, colors);
    const cover = "data:image/webp;base64,"+fs.readFileSync(path.join(__dirname,"public/1.webp")).toString("base64");
    assert.ok((await member("siteBanner",{slot:0,cover})).error);
    assert.ok((await owner("siteBanner",{slot:3,cover})).error);
    await owner("siteBanner",{slot:0,cover});
    assert.match((await client()("read")).appearance.banners[0], /^\/cover\//);
    await owner("siteBanner",{slot:0,reset:true});
    assert.equal((await client()("read")).appearance.banners[0],undefined);
    assert.ok((await member("adminReset",{id:first.me.id})).error);
    assert.ok((await owner("adminReset",{id})).issued.temp);
    assert.ok(!(await member("read")).me);
    assert.ok((await member("login",{email:data.email,pass:"new-pass-123"})).error);
    const temp=(await owner("adminReset",{id})).issued.temp;
    const login={email:data.email,pass:temp};
    assert.ok((await member("login",login)).me);
    await owner("adminLock",{id,locked:true});
    assert.ok(!(await member("read")).me);
    assert.ok((await member("login",login)).error);
    await owner("adminLock",{id,locked:false});
    assert.ok((await member("login",login)).me.mustChange);
  } finally {
    const closed=require("node:events").once(app,"close");
    app.kill();
    await closed;
  }
});
