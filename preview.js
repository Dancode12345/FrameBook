const fs = require("fs"),
  read = (f) => fs.readFileSync("public/" + f, "utf8"),
  data = (f) =>
    "data:" +
    (f.endsWith("webp") ? "image/webp" : "font/woff2") +
    ";base64," +
    fs.readFileSync("public/" + f).toString("base64");
let css = read("style.css").replace(
  /url\(([^)]+)\)/g,
  (_, f) => "url(" + data(f.replace(/['"]/g, "")) + ")",
);
const rules = fs
  .readdirSync("public/modules")
  .map((name) => {
    const path = "modules/" + name + "/actions";
    if (!fs.existsSync("public/" + path + ".js")) return "";
    return (
      'offlineRules["./' +
      path +
      '"] = (()=>{const module={};\n' +
      read(path + ".js") +
      "\nreturn module.exports;})();"
    );
  })
  .join("\n");
const images = Array.from({ length: 6 }, (_, i) => data(i + ".webp"));
const sampleImages = Array.from({ length: 7 }, (_, i) => data("sample-" + (i+1) + ".webp"));
const prelude =
  "const images=" + JSON.stringify(images) + ",sampleImages=" + JSON.stringify(sampleImages) + ",offlineRules={};\n" + rules;
const html = read("index.html")
  .replace(/<link[^>]*style.css[^>]*>/, () => "<style>" + css + "</style>")
  .replace(/<script src="([^"]+)"><\/script>/g, (_, path) => {
    const code = read(path)
      .replace("${[0, 4, 3][slide]}.webp", "${images[[0, 4, 3][slide]]}");
    return (
      "<script>\n" +
      (path === "core.js" ? prelude : "") +
      "\n" +
      code +
      "\n</script>"
    );
  });
fs.writeFileSync("FrameBook.html", html);
