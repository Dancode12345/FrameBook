const imageFormats = {
  avatar: ["Ảnh đại diện", 1, 1, 480],
  service: ["Ảnh minh hoạ hoặc sản phẩm", 4, 3, 1440],
  banner: ["Ảnh bìa trang chủ", 5, 2, 2000],
};
function imageEditor(kind, source = "", required = false) {
  const [title, w, h] = imageFormats[kind];
  return `<div class="image-editor" data-kind="${kind}" data-required="${required}" data-src="${esc(source)}">
    <label>${title} · ${w}:${h}
      <input type="file" accept="image/jpeg,image/png,image/webp" ${required && !source ? "required" : ""}>
    </label>
    <small>JPG, PNG hoặc WebP · tối đa 20 MB</small>
    ${kind === "banner" ? '<small>Trên điện thoại, phần giữa ảnh được ưu tiên hiển thị.</small>' : ""}
    <input type="hidden" name="${kind === "avatar" ? "avatar" : "cover"}">
    <div class="crop-tools" hidden>
      <canvas class="cover-preview" aria-label="Xem trước vùng cắt"></canvas>
      <small>Kéo ảnh để căn khung hoặc dùng các thanh trượt.</small>
      <div class="row">
        <button type="button" class="soft rotate-photo">Xoay 90°</button>
        <button type="button" class="plain reset-photo">Đặt lại</button>
      </div>
      ${[["zoom","Thu phóng",100,400,100],["x","Ngang",-100,100,0],["y","Dọc",-100,100,0],
         ["light","Độ sáng",40,160,100],["contrast","Tương phản",40,160,100],
         ["color","Bão hoà",0,200,100],["warm","Ấm / lạnh",-60,60,0]]
        .map(([key,label,min,max,value])=>`<label>${label}<input type="range" data-key="${key}" min="${min}" max="${max}" value="${value}"><output>${value}</output></label>`).join("")}
    </div></div>`;
}
function mountEditor(dialog) {
  const root = dialog.querySelector(".image-editor"), kind = root.dataset.kind;
  const requiredCover = root.dataset.required === "true";
  const [,rw,rh,maxWidth] = imageFormats[kind];
  const form = root.closest("form"), input = root.querySelector("input[type=file]");
  const submit = form.querySelector("button:not([type=button])");
  const result = root.querySelector("input[type=hidden]"), tools = root.querySelector(".crop-tools");
  const canvas = root.querySelector("canvas"), error = dialog.querySelector(".err");
  const sliders = Object.fromEntries([...tools.querySelectorAll("input")].map(el => [el.dataset.key,el]));
  let img, turn = 0, dirty = false, drag, frame;
  const val = key => Number(sliders[key].value);
  function draw(target, width) {
    target.width = width;
    const height = target.height = Math.round(width*rh/rw);
    const ctx = target.getContext("2d",{willReadFrequently:true});
    const w = turn%2 ? img.height : img.width, h = turn%2 ? img.width : img.height;
    const scale = Math.max(width/w,height/h)*val("zoom")/100;
    const dx = Math.max(0,(w*scale-width)/2), dy = Math.max(0,(h*scale-height)/2);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0,0,width,height);
    ctx.translate(width/2+dx*val("x")/100,height/2+dy*val("y")/100);
    ctx.rotate(turn*Math.PI/2);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img,-img.width*scale/2,-img.height*scale/2,img.width*scale,img.height*scale);
    const light=val("light")/100, contrast=val("contrast")/100, color=val("color")/100, warm=val("warm");
    if (light!==1 || contrast!==1 || color!==1 || warm) {
      const pixels=ctx.getImageData(0,0,width,height), d=pixels.data;
      for (let i=0;i<d.length;i+=4) {
        const gray=.213*d[i]+.715*d[i+1]+.072*d[i+2];
        const base=(gray*(1-color)*light-128)*contrast+128, gain=color*light*contrast;
        d[i]=base+d[i]*gain+warm;
        d[i+1]=base+d[i+1]*gain;
        d[i+2]=base+d[i+2]*gain-warm;
      }
      ctx.putImageData(pixels,0,0);
    }
    return {dx,dy};
  }
  let bounds;
  function preview() {
    for (const el of Object.values(sliders)) el.nextElementSibling.value = el.value;
    bounds = draw(canvas,kind==="avatar"?320:720);
  }
  function update() {
    dirty = true;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(preview);
  }
  function reset() {
    turn=0;
    for (const el of Object.values(sliders)) el.value=el.defaultValue;
    preview();
  }
  tools.oninput=update;
  tools.querySelector(".rotate-photo").onclick=()=>{turn=(turn+1)%4;update()};
  tools.querySelector(".reset-photo").onclick=()=>{reset();dirty=true};
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:val("x"),top:val("y")};
  };
  canvas.onpointermove=e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const rect=canvas.getBoundingClientRect();
    if (bounds.dx>0.01) sliders.x.value=drag.left+(e.clientX-drag.x)*canvas.width/rect.width*100/bounds.dx;
    if (bounds.dy>0.01) sliders.y.value=drag.top+(e.clientY-drag.y)*canvas.height/rect.height*100/bounds.dy;
    update();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  async function load(source, isNew) {
    input.disabled=submit.disabled=true;
    error.textContent="";
    const url=isNew ? URL.createObjectURL(source) : source;
    try {
      if (isNew && (source.size>20*1024*1024 || !["image/jpeg","image/png","image/webp"].includes(source.type)))
        throw Error();
      const next=new Image();
      next.src=url;
      await next.decode();
      if (!root.isConnected) return;
      img=next;
      tools.hidden=false;
      reset();
      dirty=isNew;
    } catch {
      input.value="";
      error.textContent="Không đọc được ảnh. Hãy chọn JPG, PNG hoặc WebP tối đa 20 MB.";
    } finally {
      if (isNew) URL.revokeObjectURL(url);
      input.disabled=submit.disabled=false;
    }
  }
  input.onchange=()=>{if(input.files[0]) load(input.files[0],true)};
  if (root.dataset.src) load(root.dataset.src,false);
  form.addEventListener("submit",e=>{
    try {
      if (submit.disabled) throw Error("Vui lòng chờ ảnh tải xong.");
      if (!dirty && kind==="service" && !requiredCover) return;
      if (!dirty && kind==="avatar") {result.value=root.dataset.src;return;}
      if (!img) throw Error("Hãy chọn ảnh.");
      const target=document.createElement("canvas");
      const mime=kind==="avatar"?"image/jpeg":"image/webp";
      for (let width=maxWidth;width>=300;width=Math.floor(width*.8)) {
        draw(target,width);
        for (const quality of [.9,.78,.66]) {
          const encoded=target.toDataURL(mime,quality);
          if (encoded.startsWith("data:"+mime+";") && encoded.length<220000) {
            result.value=encoded;
            return;
          }
        }
      }
      throw Error("Không thể nén ảnh. Hãy thử ảnh khác.");
    } catch (err) {
      e.preventDefault();
      e.stopImmediatePropagation();
      error.textContent=err.message;
    }
  },true);
}

function bannerSource(i) {
  const n = [0,4,3][i];
  return db.appearance?.banners?.[i] || (typeof images === "undefined" ? n+".webp" : images[n]);
}
function editBanner(slot) {
  if (!u?.isAdmin) return;
  modal(title("Ảnh bìa "+(slot+1))+
    `<form>${imageEditor("banner", bannerSource(slot), true)}<button>Lưu ảnh bìa</button></form>`+
    (db.appearance?.banners?.[slot] ? btn("Dùng lại ảnh mặc định", `resetBanner(${slot})`) : ""));
  pop.querySelector("form").onsubmit=function(e) {
    e.preventDefault();
    api({a:"siteBanner",slot,cover:this.elements.cover.value});
  };
}
function resetBanner(slot) {
  if (confirm("Thay ảnh bìa này bằng ảnh mặc định?"))
    api({a:"siteBanner",slot,reset:true});
}
const palettes = [
  ["Rừng xanh","#244b40","#a97946","#fbfaf7"],
  ["Biển sâu","#193d60","#297496","#f2f7fa"],
  ["Đất nung","#713b32","#b75938","#fff5ec"],
  ["Hoa tím","#513960","#995f89","#faf5fb"],
];
function applyTheme(theme) {
  const root=document.documentElement;
  root.classList.toggle("custom-theme",!!theme);
  if (!theme) return;
  for (const key of ["brand","accent","paper"]) root.style.setProperty("--"+key,theme[key]);
  const rgb = theme.brand.slice(1).match(/../g).map(hex => {
    const channel = parseInt(hex,16)/255;
    return channel <= .04045 ? channel/12.92 : ((channel+.055)/1.055)**2.4;
  });
  root.style.setProperty("--brand-ink",rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722 > .18 ? "#000" : "#fff");
}
function appearancePage() {
  const colors=db.appearance?.theme;
  return title("Giao diện",go("Xem trang chủ","home"))+
    panel(`<h3>Ảnh bìa trang chủ</h3><div class="banner-list">${introductions.map(([heading],i)=>
      `<button class="banner-tile" onclick="editBanner(${i})"><img src="${bannerSource(i)}" alt="">
      <span>${i+1}. ${heading}</span><strong>Sửa ảnh bìa</strong></button>`).join("")}</div>`)+
    panel(`<h3>Màu sắc trang web</h3><p>Chọn bảng màu hoặc chỉnh từng màu để xem thử. Nhấn Lưu màu để áp dụng cho mọi người.</p>
    <form class="theme-form" oninput="showPalette(this)" onsubmit="event.preventDefault();api({a:'siteTheme',...valuesOf(this)})">
    <div class="actions">${palettes.map(([name,color],i)=>btn(`<i class="swatch" style="background:${color}"></i>${name}`,`choosePalette(this.form,${i})`)).join("")}</div>
    <div class="color-fields">${[["brand","Chủ đạo"],["accent","Điểm nhấn"],["paper","Nền trang"]].map(([key,label],i)=>
      `<label>${label}<input name="${key}" type="color" value="${colors?.[key] || palettes[0][i+1]}"></label>`).join("")}</div>
    <div class="actions"><button class="dark">Lưu màu</button>${btn("Bỏ thay đổi","render()")}${btn("Khôi phục màu mặc định","restoreTheme()","plain")}</div>
    </form>`);
}
function choosePalette(form,index) {
  ["brand","accent","paper"].forEach((key,i)=>form.elements[key].value=palettes[index][i+1]);
  showPalette(form);
}
function showPalette(form) {
  applyTheme(valuesOf(form));
}
function restoreTheme() {
  if (confirm("Khôi phục màu mặc định cho toàn trang?")) api({a:"siteTheme",reset:true});
}
