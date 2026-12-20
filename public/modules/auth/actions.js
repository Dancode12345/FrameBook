module.exports = function handle({ u, a, p, str, check }) {
  switch (a) {
    case "payout": {
      const account = str("account"),
        holder = str("holder").toUpperCase();
      check(
        /^\d{4,19}$/.test(account) && holder.length <= 70,
        "Kiểm tra tên và số tài khoản MB Bank.",
      );
      u.payout = { account, holder };
      break;
    }
    case "profile": {
      const avatar = p.avatar || "";
      check(typeof avatar === "string" && avatar.length < 220000 &&
        (!avatar || /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(avatar)), "Ảnh không hợp lệ");
      u.avatar = avatar;
      u.nickname = String(p.nickname || "").trim().slice(0,50);
      u.bio = String(p.bio || "").trim().slice(0,600);
      break;
    }
    case "bio":
      u.bio = str("info");
      break;
  }
};
