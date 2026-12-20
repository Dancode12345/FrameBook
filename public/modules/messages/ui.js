function chat(to) {
  modal(
    title(nameOf(to)) +
      db.msgs
        .filter((m) => m.to === to || m.owner === to)
        .map((m) => panel("<b>" + nameOf(m.owner) + "</b> · " + esc(m.info)))
        .join("") +
      `<form onsubmit="event.preventDefault();api({a:'msg',to:${to},info:this.info.value}).then(()=>chat(${to}))">${field("Tin nhắn", "info")}<button>Gửi</button></form>`,
  );
  pop.scrollTop = pop.scrollHeight;
}
function messagesPage() {
  return (
    title("Tin nhắn") +
    db.users
      .filter((x) => x.id !== u.id)
      .map((x) => {
        let m = db.msgs.filter((m) => [m.owner, m.to].includes(x.id)).at(-1);
        return panel(
          `<div class="row"><b>${esc(x.name)} · ${x.role}</b><div class="actions">${btn("Trò chuyện", `chat(${x.id})`)}</div></div>${m ? esc(m.info) : ""}`,
        );
      })
      .join("")
  );
}
