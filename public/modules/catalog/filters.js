// Mã dịch vụ đã lưu trong SQLite giữ nguyên, kể cả mã 5 cho thiết bị.
// [mã, tên hiển thị, mã ảnh minh hoạ có sẵn]
const photoServices = [
  [6, "Phóng sự cưới", 0],
  [0, "Cưới truyền thống", 0],
  [2, "Kỷ yếu", 2],
  [1, "Chân dung", 1],
  [7, "Áo dài", 1],
  [8, "Tết", 1],
  [3, "Sự kiện", 3],
  [9, "Sản phẩm", 5],
  [4, "Couple", 4],
  [10, "Tốt nghiệp", 2],
  [11, "Du lịch", 4],
  [12, "Marketing", 3],
];
const serviceCatalog = [...photoServices, [5, "Cho thuê", 5]];
const serviceNames = Object.fromEntries(
  serviceCatalog.map(([id, label]) => [id, label]),
);
const serviceImages = Object.fromEntries(
  serviceCatalog.map(([id, , image]) => [id, image]),
);
// Địa giới 2024. https://hue.gov.vn/Portals/0/Attachs/Nam2024/T5/4.-Phu-luc-QD-cong-bo-TTHC.pdf#page=156
const provinces = [
  "Hà Nội",
  "Quảng Nam",
  "Hà Giang",
  "Quảng Ngãi",
  "Cao Bằng",
  "Bình Định",
  "Bắc Kạn",
  "Phú Yên",
  "Tuyên Quang",
  "Khánh Hòa",
  "Lào Cai",
  "Ninh Thuận",
  "Điện Biên",
  "Bình Thuận",
  "Lai Châu",
  "Kon Tum",
  "Sơn La",
  "Gia Lai",
  "Yên Bái",
  "Đắk Lắk",
  "Hòa Bình",
  "Đắk Nông",
  "Thái Nguyên",
  "Lâm Đồng",
  "Lạng Sơn",
  "Bình Phước",
  "Quảng Ninh",
  "Tây Ninh",
  "Bắc Giang",
  "Bình Dương",
  "Phú Thọ",
  "Đồng Nai",
  "Vĩnh Phúc",
  "Bà Rịa - Vũng Tàu",
  "Bắc Ninh",
  "TP. Hồ Chí Minh",
  "Hải Dương",
  "Long An",
  "Hải Phòng",
  "Tiền Giang",
  "Hưng Yên",
  "Bến Tre",
  "Thái Bình",
  "Trà Vinh",
  "Hà Nam",
  "Vĩnh Long",
  "Nam Định",
  "Đồng Tháp",
  "Ninh Bình",
  "An Giang",
  "Thanh Hóa",
  "Kiên Giang",
  "Nghệ An",
  "Cần Thơ",
  "Hà Tĩnh",
  "Hậu Giang",
  "Quảng Bình",
  "Sóc Trăng",
  "Quảng Trị",
  "Bạc Liêu",
  "Thừa Thiên Huế",
  "Cà Mau",
  "Đà Nẵng",
].sort((a, b) => a.localeCompare(b, "vi"));
const provinceOptions = provinces.map((name) => [name, name]);
const placeKey = (name) =>
  name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^((tinh|thanh pho)\s+|tp\.?\s*)/, "")
    .replace(/[^a-z0-9đ]/g, "");
const places = new Map(provinces.map((name) => [placeKey(name), name]));
for (const [city, province] of [
  ["Hội An", "Quảng Nam"],
  ["Nha Trang", "Khánh Hòa"],
  ["Huế", "Thừa Thiên Huế"],
  ["HCM", "TP. Hồ Chí Minh"],
  ["Sài Gòn", "TP. Hồ Chí Minh"],
  ["Đà Lạt", "Lâm Đồng"],
  ["Vũng Tàu", "Bà Rịa - Vũng Tàu"],
  ["Phú Quốc", "Kiên Giang"],
])
  places.set(placeKey(city), province);
function provinceOf(city) {
  return places.get(placeKey(city));
}
const budgets = [
  ["500", "500.000 – 800.000 ₫", (price) => price >= 500000 && price < 800000],
  [
    "800",
    "800.000 – 1.200.000 ₫",
    (price) => price >= 800000 && price < 1200000,
  ],
  [
    "1200",
    "1.200.000 – 1.500.000 ₫",
    (price) => price >= 1200000 && price < 1500000,
  ],
  [
    "1500",
    "1.500.000 – 2.000.000 ₫",
    (price) => price >= 1500000 && price <= 2000000,
  ],
  ["over", "Trên 2.000.000 ₫", (price) => price > 2000000],
];
function matchesPhoto(o, filter) {
  return (
    !o.hidden &&
    o.type !== 5 &&
    (!filter.type || +filter.type === o.type) &&
    (!filter.city || filter.city === provinceOf(o.city)) &&
    (!filter.price ||
      budgets.some(
        ([key, , matches]) => key === filter.price && matches(o.price),
      ))
  );
}
if (typeof module !== "undefined")
  module.exports = {
    serviceNames,
    photoServices,
    provinces,
    provinceOf,
    budgets,
    matchesPhoto,
  };
