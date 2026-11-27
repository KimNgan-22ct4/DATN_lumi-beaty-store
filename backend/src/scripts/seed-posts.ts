import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) throw new Error("Thiếu DATABASE_URL: đặt chuỗi kết nối PostgreSQL trong backend/.env (xem frontend/env.example)");

const SEED_POSTS = [
  {
    title: "Bí quyết cho làn da căng bóng chuẩn Glass Skin Hàn Quốc",
    slug: "bi-quyet-lan-da-cang-bong-glass-skin-chuan-han-quoc",
    status: "published",
    excerpt: "Làn da căng mọng, bóng bẩy và trong suốt như gương (Glass Skin) luôn là niềm mơ ước của nhiều cô gái. Hãy cùng Lumi Beauty khám phá quy trình dưỡng da 5 bước đơn giản để đạt được làn da chuẩn Hàn nhé.",
    body: `Làn da căng mọng, bóng bẩy và trong suốt như gương (Glass Skin) luôn là niềm mơ ước của nhiều tín đồ làm đẹp. Đây không chỉ là xu hướng trang điểm mà thực chất là kết quả của một làn da khỏe mạnh, đủ ẩm từ sâu bên trong. Hãy cùng Lumi Beauty khám phá quy trình dưỡng da đơn giản mà hiệu quả cao để đạt được làn da chuẩn Hàn nhé.

### Bước 1: Làm sạch kép (Double Cleansing)
Bí quyết của làn da sạch mụn và khỏe mạnh bắt đầu bằng việc làm sạch sâu. Dù bạn không trang điểm, bụi bẩn và dầu thừa vẫn bám sâu trong lỗ chân lông.
- **Tẩy trang**: Sử dụng dầu hoặc nước tẩy trang dịu nhẹ để hòa tan lớp bã nhờn, kem chống nắng.
- **Sữa rửa mặt**: Sử dụng loại sữa rửa mặt có độ pH cân bằng (khoảng 5.5) để làm sạch sâu mà không gây khô căng da.

### Bước 2: Cân bằng da bằng Hydrating Toner
Sau khi rửa mặt, da rất dễ mất nước. Sử dụng một loại toner cấp ẩm sâu ngay lập tức giúp phục hồi màng ẩm, mở đường cho các dưỡng chất tiếp theo thẩm thấu tốt hơn. Nên ưu tiên các thành phần như Hyaluronic Acid, Centella Asiatica (rau má) hoặc chiết xuất hoa cúc.

### Bước 3: Nạp năng lượng với Essence hoặc Serum chuyên sâu
Đây là linh hồn của chu trình Glass Skin. Hãy chọn một loại serum cấp nước đa tầng hoặc tinh chất dưỡng sáng. Các hoạt chất như Niacinamide, Hyaluronic Acid, B5 hoặc dịch ốc sên sẽ giúp tái tạo bề mặt da, mang lại độ đàn hồi căng mọng tự nhiên.

### Bước 4: Khóa ẩm bằng Kem dưỡng mỏng nhẹ
Để lớp ẩm không bị bay hơi, một lớp kem dưỡng khóa ẩm là vô cùng cần thiết. Bạn nên chọn loại gel-cream mỏng nhẹ để da hấp thụ tối đa mà không gây bí tắc gây mụn, đặc biệt trong thời tiết nóng ẩm tại Việt Nam.

### Bước 5: Luôn luôn bảo vệ da bằng Kem chống nắng
Mọi nỗ lực dưỡng da sẽ đổ bể nếu làn da của bạn không được bảo vệ trước tia UV. Kem chống nắng phổ rộng SPF 50+ là bước bắt buộc mỗi buổi sáng. Chọn loại chống nắng nâng tông nhẹ hoặc có finish căng bóng tự nhiên để nhân đôi hiệu ứng Glass Skin.

Kiên trì thực hiện quy trình này trong 2-3 tuần, bạn chắc chắn sẽ nhận thấy sự thay đổi rõ rệt: làn da mềm mịn hơn, lỗ chân lông thu nhỏ và đặc biệt là độ glow tự nhiên đầy sức sống dưới ánh mặt trời!`,
    metaTitle: "Bí quyết dưỡng da căng bóng Glass Skin chuẩn Hàn Quốc - Lumi Beauty",
    metaDescription: "Tìm hiểu quy trình 5 bước dưỡng da căng mọng, bóng bẩy chuẩn Glass Skin Hàn Quốc cùng các chuyên gia Lumi Beauty. Đơn giản, dễ thực hiện và hiệu quả cao.",
    meta: {
      featuredImage: "https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?q=80&w=800&auto=format&fit=crop",
      category: "Skincare",
      categorySlug: "skincare",
      tags: ["Skincare", "K-Beauty", "Dưỡng ẩm"]
    }
  },
  {
    title: "Hướng dẫn chọn kem chống nắng phù hợp nhất cho từng loại da",
    slug: "huong-dan-chon-kem-chong-nang-phu-hop-tung-loai-da",
    status: "published",
    excerpt: "Bạn có biết kem chống nắng là 'vũ khí tối thượng' chống lão hóa? Chọn đúng kem chống nắng cho da dầu mụn, da khô hay da nhạy cảm sẽ giúp bảo vệ tối đa mà không lo lên mụn.",
    body: `Nhiều người thường phàn nàn rằng dùng kem chống nắng bị lên mụn, bí da hoặc xỉn màu. Tuy nhiên, vấn đề không nằm ở kem chống nắng mà nằm ở việc chọn sản phẩm chưa thực sự phù hợp với loại da của mình.

### 1. Da dầu và hỗn hợp thiên dầu
- **Đặc điểm**: Tuyến bã nhờn hoạt động mạnh, dễ bít tắc lỗ chân lông và xỉn màu vào cuối ngày.
- **Lựa chọn phù hợp**: Nên tìm từ khóa "No Sebum", "Oil Free", "Matte" hoặc "Fluid". Hãy chọn kem chống nắng hóa học hoặc lai vật lý có kết cấu dạng gel, sữa mỏng nhẹ, thấm nhanh và kiềm dầu tốt để tránh tình trạng da bóng dầu và vón cục.

### 2. Da khô và thiếu nước
- **Đặc điểm**: Da thường căng, bong tróc nhẹ và xuất hiện nếp nhăn li ti khi thiếu ẩm.
- **Lựa chọn phù hợp**: Chọn kem chống nắng vật lý hoặc lai có chứa các thành phần dưỡng ẩm cao như Glycerin, Hyaluronic Acid hoặc Ceramides. Kết cấu dạng cream hoặc milk ẩm mượt sẽ giúp da duy trì độ mịn màng suốt cả ngày dài.

### 3. Da nhạy cảm và da đang treatment
- **Đặc điểm**: Dễ kích ứng, mẩn đỏ trước các tác nhân môi trường hoặc thành phần hóa học mạnh.
- **Lựa chọn phù hợp**: Kem chống nắng thuần vật lý (chứa Zinc Oxide và Titanium Dioxide) là lựa chọn an toàn nhất vì chúng không thấm sâu vào da mà chỉ tạo màng bảo vệ phản xạ ánh sáng trên bề mặt da. Tránh các sản phẩm chứa cồn khô, hương liệu nhân tạo và parabens.

### Lưu ý quan trọng khi sử dụng:
1. **Lượng bôi đủ**: Hãy bôi khoảng 2 đốt ngón tay cho toàn bộ khuôn mặt để đảm bảo màng chống nắng đạt chỉ số SPF bảo vệ tối ưu.
2. **Bôi lại sau mỗi 2-4 tiếng**: Kem chống nắng sẽ giảm dần tác dụng dưới ánh nắng và mồ hôi.
3. **Tẩy trang kỹ**: Vào cuối ngày, bắt buộc tẩy trang bằng nước/dầu tẩy trang chuyên dụng để loại bỏ hoàn toàn màng chống nắng cứng đầu, tránh gây bít tắc sinh mụn ẩn.`,
    metaTitle: "Cách chọn kem chống nắng phù hợp với từng loại da - Lumi Beauty",
    metaDescription: "Hướng dẫn chi tiết từ Lumi Beauty cách lựa chọn kem chống nắng hoàn hảo cho da dầu mụn, da khô và da nhạy cảm đang treatment để bảo vệ da tối ưu nhất.",
    meta: {
      featuredImage: "https://images.unsplash.com/photo-1526947425960-945c6e72858f?q=80&w=800&auto=format&fit=crop",
      category: "Chống nắng",
      categorySlug: "sunscreen",
      tags: ["Chống nắng", "SPF 50+", "Skincare"]
    }
  },
  {
    title: "Tinh chất Serum: Chìa khóa vàng giúp đẩy lùi lão hóa da hiệu quả",
    slug: "tinh-chat-serum-chia-khoa-vang-giup-day-lui-lao-hoa-da",
    status: "published",
    excerpt: "Serum chứa hàm lượng hoạt chất cực cao có khả năng thẩm thấu sâu vào tầng hạ bì của da. Tìm hiểu cách sử dụng Retinol, Vitamin C, Hyaluronic Acid để trẻ hóa làn da.",
    body: `Khi bước qua tuổi 25, lượng Collagen tự nhiên trên da bắt đầu sụt giảm trung bình 1% mỗi năm. Đây là thời điểm các dấu hiệu lão hóa như vết chân chim, nám, tàn nhang và da chùng nhão bắt đầu âm thầm xuất hiện. Để ngăn chặn và khắc phục quá trình này, chỉ dùng kem dưỡng ẩm là chưa đủ. Bạn cần một loại tinh chất Serum chứa hoạt chất nồng độ cao thẩm thấu sâu vào tầng hạ bì.

### Tại sao lại là Serum?
Serum có cấu trúc phân tử siêu nhỏ, nhẹ hơn kem dưỡng rất nhiều. Điều này giúp chúng có thể len lỏi qua các lớp sừng để tác động trực tiếp vào các tế bào da bị tổn thương, sửa chữa và kích thích tái tạo sâu bên trong.

### Các hoạt chất vàng chống lão hóa cần có trong Serum:

1. **Retinol (Dẫn xuất Vitamin A)**:
   Hoạt chất được kiểm chứng lâm sàng mạnh mẽ nhất trong việc tăng tốc độ thay mới tế bào da, làm mờ nếp nhăn và tăng sinh Collagen mạnh mẽ. Người mới bắt đầu nên dùng nồng độ thấp (0.1% - 0.3%) và dùng vào ban đêm.
   
2. **Vitamin C (L-Ascorbic Acid / EAA)**:
   Chất chống oxy hóa cực mạnh giúp trung hòa gốc tự do từ ánh nắng mặt trời và ô nhiễm môi trường, làm sáng đều màu da và hỗ trợ hiệu quả cho kem chống nắng khi thoa vào buổi sáng.
   
3. **Hyaluronic Acid (HA) & Vitamin B5**:
   Cặp đôi hoàn hảo giúp ngậm nước sâu, làm đầy các rãnh nhăn nông do thiếu nước và phục hồi màng bảo vệ da hư tổn nhanh chóng.

### Cách kết hợp khoa học trong chu trình dưỡng da hàng ngày:
- **Buổi sáng**: Làm sạch -> Toner -> Serum Vitamin C -> Kem dưỡng -> Kem chống nắng.
- **Buổi tối**: Tẩy trang -> Sữa rửa mặt -> Toner -> Serum HA/B5 -> Serum Retinol (2-3 lần/tuần) -> Kem dưỡng ẩm khóa ẩm.

Đừng đợi đến khi nếp nhăn hằn sâu mới bắt đầu chống lão hóa. Đầu tư vào một lọ serum chất lượng ngay hôm nay là quyết định thông minh nhất để giữ mãi nét tươi trẻ cho làn da của bạn.`,
    metaTitle: "Serum chống lão hóa da: Cách sử dụng hoạt chất khoa học - Lumi Beauty",
    metaDescription: "Khám phá các loại hoạt chất serum đỉnh cao giúp chống lão hóa da vượt trội như Retinol, Vitamin C, HA từ cẩm nang Skincare chuyên sâu của Lumi Beauty.",
    meta: {
      featuredImage: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?q=80&w=800&auto=format&fit=crop",
      category: "Serum & Essence",
      categorySlug: "serum",
      tags: ["Serum", "Chống lão hóa", "Skincare"]
    }
  },
  {
    title: "Phong cách trang điểm tự nhiên Clean Girl hàng ngày đầy quyến rũ",
    slug: "phong-cach-trang-diem-tu-nhien-hang-ngay-quyen-ru",
    status: "published",
    excerpt: "Xu hướng trang điểm Clean Girl, tự nhiên tôn lên đường nét mộc mạc đang lên ngôi. Chỉ với 10 phút, bạn đã sở hữu vẻ ngoài tươi tắn, tràn đầy sức sống.",
    body: `Đã qua rồi thời kỳ của những lớp nền dày cộp, tạo khối sắc sảo và hàng mi giả nặng nề. Xu hướng trang điểm hiện đại hướng đến sự tự nhiên, mỏng nhẹ và tôn vinh những đường nét mộc mạc vốn có của gương mặt. Phong cách "Clean Girl" hay còn gọi là "trang điểm tựa không điểm phấn" đang trở thành xu hướng được các cô nàng văn phòng, học sinh sinh viên ưa chuộng bậc nhất.

Hãy cùng Lumi Beauty thực hiện layout trang điểm này chỉ với 5 bước đơn giản trong 10 phút:

### Bước 1: Lớp lót căng bóng (Glowy Base)
Để có lớp nền tự nhiên nhất, chìa khóa chính là dưỡng ẩm thật kỹ trước khi makeup. Hãy thoa một lớp kem dưỡng nhẹ hoặc serum ẩm mượt. Sau đó, sử dụng kem lót nâng tông nhẹ hoặc kem chống nắng có hiệu ứng bóng khỏe.

### Bước 2: Nền mỏng như sương (Dewy Skin)
Thay vì kem nền độ che phủ cao (Foundation), hãy chọn cushion dạng dewy hoặc kem dưỡng có màu (Tinted Moisturizer). Dùng bông mút ẩm dặm đều từ tâm khuôn mặt ra ngoài. Che khuyết điểm chỉ chấm ở những nốt mụn đỏ hoặc quầng thâm mắt để giữ lại tối đa vẻ mộc mạc của làn da.

### Bước 3: Chân mày tự nhiên chải ngược (Feathery Brows)
Sử dụng chì kẻ mày vẽ nhẹ những sợi tóc còn thiếu ở đuôi mày thay vì kẻ nguyên một khuôn mày sắc nét. Dùng gel chải mày không màu chải ngược các sợi lông mày lên trên để tạo cảm giác dày dặn, tự nhiên và trẻ trung.

### Bước 4: Má hồng hây hây và Mascara
- **Má hồng**: Sử dụng má hồng dạng kem để tiệp hoàn toàn vào da, tạo cảm giác như má đỏ hồng tự nhiên từ bên trong. Chấm nhẹ lên xương gò má và một chút ở sống mũi.
- **Mắt**: Kẹp mi thật cong và chải một lớp mascara mỏng nhẹ, tơi sợi để đôi mắt trông to tròn, rạng rỡ hơn.

### Bước 5: Đôi môi mọng nước (Lip Gloss / Lip Oil)
Không dùng son lì dày cộp. Layout này yêu cầu một đôi môi ẩm mượt tràn đầy sức sống. Hãy thoa một lớp son tint hồng đất nhẹ nhàng ở lòng môi, sau đó phủ một lớp son bóng (Lip Gloss) hoặc dầu dưỡng môi (Lip Oil) căng mọng lên toàn bộ môi.

Với layout trang điểm Clean Girl này, bạn sẽ tự tin xuất hiện với vẻ ngoài trẻ trung, thanh lịch và cuốn hút mọi ánh nhìn mà không hề tạo cảm giác nặng nề, bí bách cho làn da!`,
    metaTitle: "Cách trang điểm tự nhiên phong cách Clean Girl hàng ngày - Lumi Beauty",
    metaDescription: "Hướng dẫn layout trang điểm tự nhiên nhẹ nhàng hàng ngày tôn lên nét đẹp mộc mạc tươi tắn chỉ trong 10 phút từ các makeup artist của Lumi Beauty.",
    meta: {
      featuredImage: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=800&auto=format&fit=crop",
      category: "Makeup",
      categorySlug: "makeup",
      tags: ["Makeup", "Trang điểm nhẹ", "Tutorial"]
    }
  },
  {
    title: "Thế giới nước hoa: Cách chọn mùi hương phản ánh đúng cá tính",
    slug: "the-gioi-nuoc-hoa-cach-chon-mui-huong-phan-anh-ca-tinh",
    status: "published",
    excerpt: "Mùi hương là chữ ký vô hình của mỗi người. Bạn thuộc nhóm hương hoa cỏ dịu dàng, hương gỗ ấm áp hay hương biển thanh mát đầy tự do?",
    body: `Coco Chanel từng nói: "Không có sự thanh lịch nào thiếu đi hương nước hoa. Nó là một món phụ kiện vô hình, cực kỳ khó quên và là thông điệp cá nhân sâu sắc." Quật ngã mọi giác quan từ cái nhìn đầu tiên, mùi hương bạn chọn chính là "chữ ký" độc bản định danh phong cách và cá tính của riêng bạn trong tâm trí người đối diện.

Thế giới mùi hương vô cùng phong phú, nhưng thường được chia thành các nhóm hương cơ bản. Hãy cùng khám phá xem bạn phù hợp với nhóm hương nào nhé:

### 1. Nhóm hương Hoa Cỏ (Floral) - Nữ tính, Dịu dàng
- **Đặc trưng**: Mùi hương ngọt ngào, tinh tế từ các loài hoa như hoa hồng, hoa nhài, hoa mẫu đơn hay linh lan.
- **Tính cách**: Bạn là một cô gái dịu dàng, ngọt ngào, yêu thích phong cách cổ điển, lãng mạn và tinh tế.
- **Bối cảnh phù hợp**: Đi làm hàng ngày, đi hẹn hò hoặc dạo phố cuối tuần mùa xuân hè.

### 2. Nhóm hương Gỗ (Woody) - Ấm áp, Quyến rũ & Bí ẩn
- **Đặc trưng**: Hương thơm sâu lắng, trầm ấm của gỗ đàn hương, gỗ tuyết tùng, hoắc hương hoặc cỏ hương bài.
- **Tính cách**: Bạn là người độc lập, mạnh mẽ, trưởng thành và có chút bí ẩn, cuốn hút. Bạn không thích sự đại trà và muốn khẳng định cái tôi khác biệt.
- **Bối cảnh phù hợp**: Buổi tiệc tối sang trọng, mùa thu đông se lạnh hoặc những buổi gặp mặt trang trọng.

### 3. Nhóm hương Cam Chanh (Citrus) & Hương Nước (Aquatic) - Năng động, Tươi mát
- **Đặc trưng**: Vị chua thanh của chanh, bưởi, cam bergamot kết hợp cùng hương gió biển mát lạnh đầy sảng khoái.
- **Tính cách**: Bạn năng động, yêu tự do, phóng khoáng và luôn tràn đầy năng lượng tích cực.
- **Bối cảnh phù hợp**: Mùa hè rực nắng, các hoạt động thể thao ngoài trời hoặc chuyến du lịch biển.

### Mẹo xịt nước hoa giúp lưu hương trọn vẹn cả ngày:
- **Xịt vào các điểm mạch**: Cổ tay, sau tai, hõm cổ hoặc khuỷu tay trong - nơi có nhiệt độ cơ thể cao giúp hương thơm lan tỏa tự nhiên.
- **Không chà xát cổ tay sau khi xịt**: Việc chà xát sẽ phá vỡ cấu trúc phân tử của các tầng hương đầu, khiến nước hoa bay mùi nhanh hơn.
- **Dưỡng ẩm trước khi xịt**: Nước hoa bám trên làn da đủ ẩm tốt hơn rất nhiều so với làn da khô ráp. Hãy thoa một lớp kem dưỡng thể không mùi trước khi xịt nước hoa nhé.`,
    metaTitle: "Bí quyết chọn mùi hương nước hoa phù hợp tính cách - Lumi Beauty",
    metaDescription: "Khám phá các nhóm hương nước hoa kinh điển và cẩm nang lựa chọn mùi hương thể hiện trọn vẹn cá tính bản thân cùng chuyên gia Lumi Beauty.",
    meta: {
      featuredImage: "https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=800&auto=format&fit=crop",
      category: "Nước hoa",
      categorySlug: "fragrance",
      tags: ["Nước hoa", "Trending Beauty"]
    }
  }
];

async function main() {
  console.log(`🔌 Connecting to database at ${dbUrl}...`);
  const pool = new pg.Pool({ connectionString: dbUrl });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  console.log("📝 Seeding blog posts into Database...");

  // Find or check if there is an author (e.g. any User) to associate with.
  // If not, we will leave authorId as null.
  const user = await prisma.user.findFirst();
  const authorId = user ? user.id : null;
  if (user) {
    console.log(`👤 Found user for author assignment: "${user.name}" (ID: ${user.id})`);
  } else {
    console.log("⚠️ No users found in database. Setting authorId as null.");
  }

  let count = 0;
  for (const postData of SEED_POSTS) {
    // Check if post already exists
    const existing = await prisma.post.findUnique({
      where: { slug: postData.slug }
    });

    if (existing) {
      console.log(`   Post with slug "${postData.slug}" already exists. Updating...`);
      await prisma.post.update({
        where: { slug: postData.slug },
        data: {
          title: postData.title,
          status: postData.status,
          excerpt: postData.excerpt,
          body: postData.body,
          metaTitle: postData.metaTitle,
          metaDescription: postData.metaDescription,
          publishedAt: new Date(),
          meta: postData.meta as any,
          authorId: authorId
        }
      });
    } else {
      console.log(`   Creating post: "${postData.title}"`);
      await prisma.post.create({
        data: {
          title: postData.title,
          slug: postData.slug,
          status: postData.status,
          excerpt: postData.excerpt,
          body: postData.body,
          metaTitle: postData.metaTitle,
          metaDescription: postData.metaDescription,
          publishedAt: new Date(),
          meta: postData.meta as any,
          authorId: authorId
        }
      });
    }
    count++;
  }

  console.log(`✅ Success: Seeded ${count} blog posts!`);
  await prisma.$disconnect();
  await pool.end();
}

main().catch((err) => {
  console.error("❌ Error running script:", err);
  process.exit(1);
});
