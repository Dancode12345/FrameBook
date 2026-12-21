function passButton(j) {
  if (j.status !== 1 || j.handoff || (j.bookedType ?? db.offers.find(o=>o.id===j.offer)?.type)===5) return "";
  if (j.invite) return respondButton("Thu hồi yêu cầu","withdraw",j.id,j.invite.key);
  return btn("Pass lịch", "inviteEmployee("+j.id+")");
}
function inviteEmployee(id) {
  const j=job(id), deposit=j.actualDeposit ?? (j.depositDue || j.paid);
  modal(title("Pass lịch") + panel(
    `<b>${esc(j.title)} · ${customer(j)}</b><p>${fmt(j.date)} · ${j.start}–${j.end} · ${esc(j.city)}</p>
    <div class="row">Hoa hồng từ cọc <b>${money(deposit)}</b></div>
    <div class="row">Công nhân viên <b>${money(j.price-deposit)}</b></div>`) +
    (deposit>j.paid ? "<p>Khi người nhận đồng ý, phần cọc còn thiếu sẽ được ghi thu. Chỉ gửi khi đã nhận đủ cọc.</p>":"") +
    form("pass",field("Tên đăng nhập người nhận (email)","account","email")+
      field("Tên nhân viên","employee","text","","maxlength=80")+
      field("Số điện thoại nhân viên","phone","tel","","maxlength=25"),"Xác nhận",id));
}
function respondButton(label,a,id,key) {
  return btn(label,`api({a:'${a}',id:${id},key:${key}})`,a==="accept"?"dark":"soft");
}
function passPage() {
  return title("Pass lịch",go("Lịch cá nhân","jobs"))+
    (db.passed.slice().reverse().map(j=>panel(
      `<div class="row"><b>${esc(j.title)} · ${customer(j)}</b><mark>${j.status===4?"Hoàn thành":"Đã bàn giao"}</mark></div>
      <p>${fmt(j.date)} · ${j.start}–${j.end} · ${esc(j.city)}</p>
      <div class="row">${esc(j.handoff.name)} · ${esc(j.handoff.phone)}<strong>Hoa hồng ${money(j.handoff.deposit)}</strong></div>`)).join("") || empty);
}
function mailbox(){
  const messages=db.mail.filter(m=>!filter.unread || !m.read);
  return title("Thông báo",btn(icon("refresh-cw")+" Làm mới","api({a:'read'})"))+
    '<div class="actions">'+[false,true].map(v=>btn(v?"Chưa đọc":"Tất cả", "filter.unread="+v+";render()",!!filter.unread===v?"dark":"soft")).join("")+"</div>"+
    (messages.map(m=>btn(`<span><b>${esc(m.text)}</b><small>#${m.job} · ${esc(m.title)} · ${fmt(m.date)} · ${m.start}–${m.end}</small></span>
    <small>${new Date(m.at).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</small>`,
    "openMail("+m.id+")","letter "+(m.read?"":"fresh"))).join("")||empty);
}
async function openMail(id) {
  if (!await api({a:"readMail",id})) return;
  const m=db.mail.find(x=>x.id===id), h=m.invitation;
  let controls="";
  if (h && !m.result && m.id===h.key && h.to===u.id)
    controls=respondButton("Xác nhận nhận lịch","accept",m.job,h.key)+respondButton("Từ chối","decline",m.job,h.key);
  modal(title(esc(m.text)) + panel(`<small>${h?"Hoá đơn":"Lịch"} #${m.job}</small>
    <h3>${esc(m.title)} · ${esc(m.customer)}</h3>
    <p>${fmt(m.date)} · ${m.start}–${m.end}</p><p>📍 ${esc(m.city||"Chưa có địa điểm")}</p>
    ${h?`<div class="row">Giá dịch vụ (tiền công)<b>${money(h.fee)}</b></div>`:""}
    ${h ? '<details><summary>Xem hoá đơn</summary><div id="mail-bill"></div></details>' : ""}
    ${m.result?"<mark>"+esc(m.result)+"</mark>":""}`)+
    '<div class="actions">'+controls+"</div>");
  if(h) $("#mail-bill").append(invoiceCanvas({...m,id:m.job,manual:true,status:1,
    paid:0,price:h.fee,handoff:h},null));
}
// Lấy thay đổi bằng một yêu cầu nhẹ, không đóng biểu mẫu đang nhập.
let mailEpoch=0;
setInterval(async()=>{
  if (demo || !u || u.mustChange || document.hidden || pop.open) return;
  const stamp=mailEpoch, who=u.id;
  try {
    const result=await fetch("/api",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"a":"mailVersion"}'}).then(r=>r.json());
    if (stamp!==mailEpoch || pop.open || u?.id!==who) return;
    if (result.owner!==who) { await api({a:"read"},"home"); return; }
    if (result.version===(db.mail[0]?.id||0)) return;
    const next=await fetch("/api",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"a":"read"}'}).then(r=>r.json());
    if (stamp!==mailEpoch || pop.open || next.me?.id!==who) return;
    db=next; u=db.me;
    if (["desk","jobs","tasks","mail","cash","crm","pass"].includes(page)) render();
    else if ($("aside")) { $("aside").innerHTML=links(); icons(); }
    notify("Bạn có thông báo mới");
  } catch {}
},6000);
