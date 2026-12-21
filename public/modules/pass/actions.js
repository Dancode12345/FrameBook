module.exports = function ({db, u, p, id, a, j, own, str, check, received, day, send}) {
  if (a === "readMail") {
    const item = db.mail.find(m => m.id === +p.id && m.owner === id);
    check(item);
    item.read = true;
    return;
  }
  if (a === "pass") {
    check(own && j.status === 1 && j.offer && !j.invite && !j.handoff &&
      (j.bookedType ?? db.offers.find(o => o.id === j.offer)?.type) !== 5, "Lịch này không thể chuyển.");
    const login = str("account").toLowerCase();
    const to = db.users.find(x => x.login === login);
    check(to && !to.locked && to.id !== id && to.id !== j.client, "Nhập đúng email đăng nhập của người nhận lịch, không dùng biệt danh.");
    const phone = str("phone").replace(/[ .()-]/g,"");
    check(/^\+?\d{8,15}$/.test(phone), "Số điện thoại không hợp lệ.");
    const paid = received(db,j.id), deposit = j.actualDeposit ?? (j.depositDue || paid);
    check(paid >= 0 && paid <= deposit && deposit < j.price, "Kiểm tra tiền cọc và số tiền đã thu.");
    j.invite = {to:to.id, from:id, name:str("employee"), phone, deposit, fee:j.price-deposit,
      key:db.mail.length+1};
    send(to.id,j,"Lời mời nhận lịch từ " + u.name,j.invite);
    send(id,j,"Đang chờ phản hồi từ " + to.name,j.invite);
    return;
  }
  const h = j?.invite;
  check(h && h.key === +p.key && j.owner === h.from && j.status === 1,"Lời mời không còn hiệu lực.");
  check(a === "withdraw" ? own : h.to === id);
  if (a === "accept") {
    const delta = h.deposit - received(db,j.id);
    check(delta >= 0 && !db.users[h.from].locked);
    if (delta) db.cash.unshift({owner:h.from,job:j.id,date:day(),price:delta,
      name:"Hoa hồng • "+j.title,category:"Hoa hồng",automatic:true});
    for (const c of db.cash) if (c.job === j.id && !c.void && c.price > 0 && c.owner === h.from)
      c.category = "Hoa hồng";
    j.owner = id;
    if (j.manual) j.client = id;
    j.handoff = h;
    j.settled = true;
  }
  delete j.invite;
  const status = {accept:"Đã nhận lịch", decline:"Đã từ chối", withdraw:"Đã thu hồi"}[a];
  for (const m of db.mail) if (m.invitation?.key === h.key) m.result = status;
  for (const who of [h.from,h.to]) send(who,j,status+" · "+u.name,h);
};
