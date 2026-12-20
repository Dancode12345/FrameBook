module.exports = function handle({ u, a, str, check }) {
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
    case "bio":
      u.bio = str("info");
      break;
  }
};
