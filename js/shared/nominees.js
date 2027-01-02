/**
 * nominees.js — Data of the voting hero (js/home/hero.js).
 *
 * CATEGORIES: names and order as on https://wechoice.vn/
 * NOMINEES:   wording from "WC26 - Mô tả đề cử top 21"; "|" = where the name breaks when it needs two lines.
 *
 * SAMPLE DATA, to be replaced by the backend: order = ranking, votes, trend, photo (4:5, at least 1240 × 1550).
 * The 21 nominees belong to "Nhân vật truyền cảm hứng"; the other categories show the same 21 in another order for now.
 */
export const CATEGORIES = [
  "Nhân vật truyền cảm hứng",
  "Ca sĩ/ Rapper được yêu thích nhất",
  "Bài hát của năm",
  "Phim điện ảnh của năm",
  "Sự kiện âm nhạc/ Concert của năm",
  "Album/ EP của năm",
  "Nghệ sĩ có hoạt động nổi bật của năm",
  "Lễ hội của năm",
  "Cùng Việt Nam rực rỡ",
  "Rising Artist",
  "Young Face powered by VPBank Prime",
  "Young Space",
  "Dự án CSR Truyền Cảm Hứng",
  "Vươn mình ra biển lớn"
];

const TOP_21 = [
  ["Anh hùng Lao động –| Kỹ sư Hồ Quang Cua", "40 năm kiên trì tạo ra giống gạo ngon nhất thế giới"],
  ["Bà| Nguyễn Thị Lệ", "Người phụ nữ gần 60 năm giữ lời hẹn với liệt sĩ Huỳnh Văn Quên"],
  ["Bác sĩ quân y| Trần Văn Bản", "Gần 50 năm vẽ những tấm bản đồ đưa đồng đội về với mẹ"],
  ["Ca sĩ| CONGB", "Biến hành trình vượt qua giới hạn bản thân thành nguồn cảm hứng cho thế hệ trẻ dám tin vào lựa chọn, kiên trì với ước mơ và làm điều trái tim muốn hát"],
  ["Ca sĩ, nhạc sĩ| GREY D", "Dũng cảm lùi lại phía sau, gạt bỏ hào quang để lắng nghe chính mình, tìm lại bản sắc và trở về với âm nhạc bằng tâm thế trưởng thành hơn"],
  ["Ca sĩ| Phùng Khánh Linh", "10 năm kiên định với con đường âm nhạc riêng, theo đuổi bản sắc đến cùng để chứng minh rằng thành công không nhất thiết phải đến từ việc chạy theo số đông"],
  ["Cô giáo mầm non| Hoàng Thị Hiền", "Cô giáo Nghệ An mất một chân sau lần quên mình cứu học trò 2 tuổi, vẫn kiên cường nuôi ước mơ trở lại bục giảng"],
  ["Nghệ sĩ| Đinh Viết Tường", "Vượt qua mặc cảm về hội chứng Tourette để theo đuổi đam mê, trở thành mặt trời của chính mình để thắp những tháng ngày tăm tối"],
  ["Diễn viên| Võ Điền Gia Huy", "10 năm bền bỉ với nghề diễn, vai diễn càng gai góc càng gây ấn tượng đậm sâu, tự chữa lành nỗi niềm riêng để bước tiếp, lấy tình yêu thương của mẹ làm chỗ dựa"],
  ["Đại úy| Phạm Thế Quang", "Người lính dấn thân nơi hiểm nguy, người thầy gieo mầm lòng quả cảm cho thế hệ chiến sĩ trẻ"],
  ["Đạo diễn| Nguyễn Phan Quang Bình", "Gần một thập kỷ theo đuổi giấc mơ đưa câu chuyện lịch sử Việt Nam lên màn ảnh rộng"],
  ["Đạo diễn| Phương Vũ", "Đạo diễn trẻ tạo dấu ấn bằng ngôn ngữ hình ảnh táo bạo, đưa sức sáng tạo của người Việt vào các dự án quốc tế, từ K-pop đến hợp tác cùng Apple"],
  ["GS.TS| Thái Kim Lan", "Hơn nửa thế kỷ mang văn hóa Việt ra thế giới, trở về Huế gìn giữ những ký ức và di sản của quê hương"],
  ["MC, Nhà sáng tạo nội dung| Khánh Vy", "Một thập kỷ từ hiện tượng mạng đến MC cầm trịch những chương trình lớn, không ngừng học hỏi và chinh phục những vai trò mới"],
  ["Nghệ sĩ đa phương tiện| Trung Bảo", "Từ beatbox đến nghệ thuật số, người đồng sáng tạo Voice Gems biến giọng nói con người thành tác phẩm nghệ thuật, lưu giữ ký ức bằng công nghệ"],
  ["Nghệ sĩ| Thơm (Da LAB)", "Bước ra khỏi vùng an toàn sau nhiều năm gắn bó với Da LAB để khám phá những khả năng mới của bản thân"],
  ["Nguyễn Ngọc| Nhất Thương", "Người anh cả ở Gia Lai 12 năm thay cha mẹ đã khuất nuôi các em, gây xúc động khi bật khóc ngày em út tốt nghiệp thủ khoa trường quân đội"],
  ["Nhà sáng tạo nội dung| Khoai Lang Thang", "Gần 10 năm rong ruổi khắp thế giới, kể những câu chuyện về ẩm thực, văn hóa và tình người"],
  ["Nhà thiết kế| Lim Feng", "Đưa thiết kế thời trang Việt lên sân khấu quốc tế cùng The Weeknd"],
  ["“Người hùng”| Thân Nhơn", "Người đàn ông ở Đà Nẵng dũng cảm cứu người trước mũi tàu hỏa"],
  ["Trường| Hy Vọng", "5 năm viết tiếp ước mơ cho hơn 300 em nhỏ mất cha mẹ vì đại dịch Covid-19"]
];

const SAMPLE_PHOTOS = 5;
const complete = ([name, desc], i) => ({
  name: name.replace("|", ""),
  lines: name.split("| "),
  desc,
  votes: 232200, // sample
  trend: i === 1 || i === 3 ? "down" : "up", // sample
  photo: `assets/images/hero/sample-${(i % SAMPLE_PHOTOS) + 1}.webp`, // sample
  link: "detail.html"
});

const NOMINEES = TOP_21.map(complete);

export const nomineesOf = (category) => {
  const shift = (CATEGORIES.indexOf(category) * 4) % NOMINEES.length; // sample
  return [...NOMINEES.slice(shift), ...NOMINEES.slice(0, shift)].map((item, i) => ({ ...item, votes: item.votes - ((i * 7919 * shift) % 90000) }));
};
