const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { once } = require("node:events");
const { seed, act, view } = require("./public/core");

test("Homepage ranks up to 20 public photo packages independently of search", () => {
  const ctx = {filter:{city:"Huế"}};
  require("node:vm").runInNewContext(readFileSync("public/modules/catalog/ui.js","utf8"),ctx);
  const offers = Array.from({length:25}, (_,id) => ({id,type:1,likes:25-id}));
  offers[0].hidden = true;
  offers[1].sample = true;
  offers[2].type = 5;
  offers[24].likes = 22;
  const top = ctx.topOffers(offers);
  assert.equal(top.length,20);
  assert.deepEqual(Array.from(top.slice(0,3),o=>o.id),[24,3,4]);
  assert.equal(top.at(-1).id,21);
  assert.equal(ctx.topOffers(offers.slice(0,3)).length,0);
});

test("Each account adds one like, may undo it, and cannot see other voter IDs", () => {
  const d = seed();
  const like = (uid,liked) => act(d,d.users[uid],{a:"likeOffer",id:1,liked});
  like(0,true); like(0,true); like(1,true);
  assert.equal(view(d,null).offers[0].likes,2);
  assert.equal(view(d,null).offers[0].likedBy,undefined);
  like(0,false);
  assert.equal(view(d,d.users[1]).offers[0].liked,true);
  assert.equal(view(d,d.users[0]).offers[0].liked,false);
  assert.equal(view(d,null).offers[0].likes,1);
  d.offers[0].hidden = true;
  assert.throws(()=>like(0,true));
  d.offers[0].hidden = false;
  d.users[5].locked = true;
  assert.throws(()=>like(0,true));
});

test("SQLite HTTP uploads, replaces and serves an independent cover for each offer", async t => {
  const app = require("node:child_process").spawn(process.execPath,["server.js"],
    {env:{...process.env,DB_FILE:":memory:",PORT:"0"}});
  t.after(()=>app.kill());
  const url = (await once(app.stdout,"data"))[0].toString().trim().split(" ").at(-1);
  const shared = await fetch(url + "/?fbclid=example&utm_source=chat");
  assert.equal(shared.status, 200);
  assert.match(shared.headers.get("content-type"), /text\/html/);
  assert.equal(await shared.text(), await (await fetch(url + "/")).text());
  assert.equal((await fetch(url + "/app.js?v=2")).status, 200);
  assert.equal((await fetch(url + "/api?source=chat")).ok, false);
  const session = () => {
    let cookie = "";
    return async (a,fields) => {
      const r = await fetch(url+"/api",{method:"POST",headers:{cookie,"Content-Type":"application/json"},
        body:JSON.stringify({a,...fields})});
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      return r.json();
    };
  };
  const alice = session(), bob = session();
  for (const [api,name] of [[alice,"Alice"],[bob,"Bob"]])
    assert.ok((await api("signup",{name,email:name+"@example.org",pass:"test-account"})).me);
  const data = i => readFileSync("public/sample-"+i+".webp");
  const cover = i => "data:image/webp;base64,"+data(i).toString("base64");
  const item = {title:"Kỷ yếu",city:"Huế",type:2,info:"Lớp 12",price:1000000};
  const first = (await alice("offer",{...item,cover:cover(1)})).offers.at(-1);
  const second = (await alice("offer",{...item,cover:cover(2)})).offers.at(-1);
  const id = first.id;
  assert.match(first.cover,/^\/cover\//);
  assert.ok((await bob("cover",{id,cover:cover(3)})).error);
  assert.ok((await alice("cover",{id,cover:"data:image/webp;base64,UklGRabc"})).error);
  await bob("likeOffer",{id,liked:true});
  await alice("cover",{id,cover:cover(3)});
  const offers = (await session()("read")).offers;
  const updated = offers.find(o=>o.id===id);
  assert.equal(updated.likes,1);
  assert.notEqual(updated.cover,first.cover);
  for (const [src,n] of [[updated.cover,3],[second.cover,2]]) {
    const r = await fetch(url+src);
    assert.equal(r.headers.get("content-type"),"image/webp");
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),data(n));
  }
  assert.equal((await fetch(url+first.cover)).status,404);
  assert.ok((await bob("deleteOffer",{id})).error);
  await alice("deleteOffer",{id});
  assert.equal((await fetch(url+updated.cover)).status,404);
  assert.equal((await fetch(url+second.cover)).status,200);
  assert.ok(!(await session()("read")).offers.some(o => o.id === id));
});

test("Editing preserves existing bookings, visibility and likes, and Pass uses login despite duplicate nicknames", () => {
  const d = seed();
  const owner = d.users[2], o = d.offers[2], job = d.jobs[1];
  const original = {title:job.title, price:job.price};
  d.users[1].nickname = d.users[3].nickname = "Mây";
  o.hidden = true;
  o.likedBy = [0,1];
  const edit = {a:"editOffer",id:o.id,price:890000,type:5,title:"Đèn",city:"Huế",info:"Ánh sáng"};
  assert.throws(()=>act(d,d.users[1],edit));
  act(d,owner,edit);
  assert.equal(o.hidden,true);
  assert.deepEqual(o.likedBy,[0,1]);
  assert.equal(job.bookedType,2);
  assert.deepEqual({title:job.title,price:job.price},original);
  const pass = {a:"pass",id:job.id,employee:"Mây",phone:"0901234567"};
  assert.throws(()=>act(d,owner,{...pass,account:"Mây"}));
  act(d,owner,{...pass,account:"DEMO3@FRAME.TEST"});
  assert.equal(job.invite.to,3);
});

test("Deleting a hidden service preserves history, blocks new bookings and never recycles IDs", () => {
  const db = seed(), actor = db.users[2];
  const job = db.jobs[1], id = job.offer, cash = structuredClone(db.cash);
  const item = {...db.offers.find(o=>o.id===id)};
  act(db, actor, {a:"hide", id});
  act(db, actor, {a:"deleteOffer", id});
  assert.equal(job.bookedType,item.type);
  assert.equal(job.price,item.price);
  assert.deepEqual(db.cash,cash);
  assert.ok(!view(db,actor).offers.some(o=>o.id===id));
  for (const a of ["book","hide","editOffer","deleteOffer"])
    assert.throws(()=>act(db,actor,{...item,a,id}));
  act(db,actor,{...item,a:"offer"});
  const latest = db.offers.at(-1).id;
  act(db,actor,{a:"deleteOffer",id:latest});
  act(db,actor,{...item,a:"offer"});
  assert.ok(db.offers.at(-1).id > latest);
});
