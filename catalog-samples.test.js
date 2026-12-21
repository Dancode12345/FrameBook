const { test } = require("node:test");
const assert = require("node:assert/strict");
const { seed, view, act } = require("./public/core");
const { matchesPhoto } = require("./public/modules/catalog/filters");

test("Neon demo offers remain visible as samples after real offers, without unlocking or booking", () => {
  const db = seed();
  db.users.forEach(user => user.locked = true);
  const user = {id: 8, name: "An", role: "Photographer"};
  db.users.push(user);
  db.offers.push({...db.offers[0], owner: 8, id: 8});
  const before = structuredClone(db.offers);
  for (const visitor of [null, user]) {
    const {offers} = view(db, visitor);
    assert.equal(offers[0].id, 8);
    assert(!offers[0].sample);
    const samples = offers.filter(o => o.sample);
    assert.equal(samples.filter(o => matchesPhoto(o, {})).length, 5);
    assert.equal(samples.filter(o => o.type === 5).length, 2);
    for (const o of samples) {
      assert(db.users[o.owner].locked);
      assert.throws(() => act(db, user, {a:"book", id:o.id, date:"2099-01-01",
        start:"09:00", end:"10:00", note:"Test"}));
    }
  }
  assert.deepEqual(db.offers, before);
  db.offers[0].hidden = true;
  user.locked = true;
  assert(!view(db, null).offers.some(o => o.id === 1 || o.id === 8));
});

test("Sample cards and details do not advertise booking or messaging", () => {
  const data = seed();
  data.users.forEach(user => user.locked = true);
  const db = view(data, null);
  let html;
  const context = { db, u: null, types: ["Cưới","Chân dung"], fav: [],
    icon: s => s, nameOf: i => db.users[i].name, btn: s => s, pic: () => "",
    money: String, esc: String, title: String, modal: s => html = s };
  require("node:vm").runInNewContext(
    require("node:fs").readFileSync(__dirname + "/public/modules/catalog/ui.js","utf8"), context);
  assert.match(context.cards([db.offers[0]]), /Chân dung · Mẫu/);
  for (const u of [null, {id:8}]) {
    context.u = u;
    context.detail(1);
    assert.match(html, /Gói mẫu/);
    assert.doesNotMatch(html, /Đăng nhập để đặt lịch|Gửi yêu cầu|Nhắn tin/);
  }
});

test("Photo cards emphasize Vietnamese concepts and respect public nickname casing", () => {
  const owner = { nickname: "NG.KHVNH" };
  const ctx = { db: { users: [owner] }, u: null, fav: [], types: [],
    icon: String, btn: String, pic: () => "", money: String, esc: String };
  require("node:vm").runInNewContext(
    require("node:fs").readFileSync(__dirname + "/public/modules/catalog/ui.js","utf8"), ctx);
  const offer = { owner: 0, title: "Concept Tự Do", type: 1 };
  assert.match(ctx.cards([offer]), /<b>CONCEPT TỰ DO<\/b>.*\s*<p>Ng\.Khvnh/);
  for (const name of ["Ng.Khvnh", "NG.Khvnh", "MiNH Studio", "ABC"]) {
    owner.nickname = name;
    assert.equal(ctx.photoName(offer), name);
  }
  assert.equal(offer.title, "Concept Tự Do");
  assert.match(ctx.cards([{...offer, type: 5, title: "Máy ảnh"}]), /<p>Máy ảnh<\/p>/);
});
