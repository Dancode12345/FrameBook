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
let js = read("app.js")
  .replace('location.protocol === "file:"', "true")
  .replace("${n}.webp", "${images[n]}")
  .replace("${[0, 4, 3][slide]}.webp", "${images[[0, 4, 3][slide]]}");
let html = read("index.html")
  .replace(/<link[^>]*style.css[^>]*>/, () => "<style>" + css + "</style>")
  .replace(/<script[\s\S]*<\/script>/, () =>
    ["icons.js", "core.js", "app.js"]
      .map(
        (f) =>
          "<script>\n" +
          (f === "app.js"
            ? "const images=" +
              JSON.stringify([0, 1, 2, 3, 4, 5].map((i) => data(i + ".webp"))) +
              ";\n" +
              js
            : read(f)) +
          "\n</script>",
      )
      .join(""),
  );
fs.writeFileSync("FrameBook.html", html);
