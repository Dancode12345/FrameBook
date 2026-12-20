module.exports = function handle({ u, a, str }) {
  switch (a) {
    case "bio":
      u.bio = str("info");
      break;
  }
};
