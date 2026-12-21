const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { seed, view, act } = require("./public/core");
function setup() {
  let d = seed();
  return [d, (id, a, n, p = {}) => act(d, d.users[id], { ...p, a, id: n })];
}
const invite = {account:"demo1@frame.test",employee:"Duy Đan",phone:"0901234567"};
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
test("Task deletion checks owner and never reuses a removed task ID", () => {
  const [d, run] = setup();
  const task = { name: "Giao ảnh", place: "Huế", date: "2028-05-03", time: "10:00" };
  d.tasks.push({ owner: 1, ...task });
  require("./public/core").migrate(d);
  const uid = d.tasks[0].uid;
  run(1, "task", 0, task);
  assert.throws(() => run(2, "deleteTask", 0, { uid }));
  run(1, "deleteTask", 0, { uid });
  run(1, "task", 0, task);
  assert.throws(() => run(1, "deleteTask", 0, { uid }));
  assert.throws(() => run(1, "done", 0, { uid }));
  assert.equal(d.tasks.length, 2);
});
test("Only the owner can delete an unlinked manual shoot, preserving IDs and cash", () => {
  const [d, run] = setup();
  const data = { ...sessionData(d), depositReceived: false };
  run(1, "manual", 0, data);
  delete d.lastJobId;
  require("./public/core").migrate(d);
  assert.throws(() => run(2, "deleteSchedule", 3));
  assert.throws(() => run(0, "deleteSchedule", 2));
  run(1, "deleteSchedule", 3);
  run(1, "manual", 0, sessionData(d));
  assert.equal(d.jobs.at(-1).id, 4);
  assert.throws(() => run(1, "deleteSchedule", 3));
  assert.throws(() => run(1, "deleteSchedule", 4));
  run(1, "cancel", 4, { expected: 300000 });
  assert.throws(() => run(1, "deleteSchedule", 4));
  assert.deepEqual(d.cash.filter(c => c.job === 4).map(c => c.price), [-300000, 300000]);
});
test("Pending and accepted pass requests prevent deletion", () => {
  const [d, run] = setup();
  run(1, "manual", 0, { ...sessionData(d), depositReceived: false });
  run(1, "pass", 3, { ...invite, account: "demo3@frame.test" });
  assert.throws(() => run(1, "deleteSchedule", 3));
  run(3, "accept", 3, {key: d.jobs[2].invite.key});
  assert.throws(() => run(3, "deleteSchedule", 3));
});
