# Bộ quy tắc viết chống văn AI

Cập nhật: 13/11/2026

## Phạm vi và mức độ bắt buộc

Mọi văn bản bạn nộp hoặc đăng phải qua hết các quy tắc trong tài liệu này. Vi phạm một quy tắc nghĩa là sửa lại trước khi nộp. Chỉ có hai ngoại lệ ghi bên dưới.

- Áp dụng cho: báo cáo đồ án, slide, mô tả sản phẩm trên web, README, commit message, email và tin nhắn công việc.
- Áp dụng cho cả tiếng Việt và tiếng Anh. Mỗi quy tắc có mã (ND, TV, CA, TB, GD, TD) để ghi chú khi sửa bài.
- Ngoại lệ 1: câu trích nguyên văn từ nguồn, đặt trong ngoặc kép và có trích dẫn.
- Ngoại lệ 2: thuật ngữ có nghĩa kỹ thuật cụ thể, ví dụ "robust regression" hay "key" trong cơ sở dữ liệu.

Mục tiêu là văn cụ thể và chính xác, không phải lách máy dò AI. Xóa hết từ cấm mà câu vẫn rỗng thông tin thì vẫn vi phạm nhóm ND.

Các quy tắc rút từ trang [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) (bản tháng 11/2026). Các sáo ngữ tiếng Việt do mình bổ sung theo cùng kiểu lỗi, trang gốc không liệt kê.

## ND: Nội dung

Mỗi câu phải nói một điều kiểm chứng được: số liệu, tên riêng, ngày tháng hoặc nguồn. Câu nào bỏ đi mà đoạn không mất thông tin thì xóa.

| Mã | Cấm | Ví dụ vi phạm | Viết thay bằng |
| --- | --- | --- | --- |
| ND1 | Thổi phồng ý nghĩa, tầm quan trọng, di sản | đóng vai trò then chốt, là minh chứng cho, đánh dấu bước ngoặt, để lại dấu ấn, mở ra kỷ nguyên mới, khẳng định vị thế, trong bối cảnh không ngừng thay đổi; serves as, is a testament to, pivotal role, marks a shift, evolving landscape, indelible mark, deeply rooted | Nêu việc cụ thể và con số. Không có số liệu hoặc nguồn thì xóa câu |
| ND2 | Mệnh đề phân tích hời hợt gắn cuối câu | ..., góp phần nâng cao; ..., qua đó khẳng định; ..., thể hiện; ..., giúp thúc đẩy; highlighting, underscoring, ensuring, reflecting, symbolizing, contributing to, fostering | Cắt mệnh đề đó. Muốn giữ thì tách thành câu riêng có bằng chứng |
| ND3 | Quan hệ mơ hồ | liên quan đến, gắn liền với, có mối liên hệ với; associated with, connected to, in connection with | Nói rõ ai làm gì, cái gì gây ra cái gì |
| ND4 | Quy nguồn mơ hồ, khái quát hóa ý kiến | các chuyên gia cho rằng, nhiều nghiên cứu chỉ ra, giới phê bình đánh giá; experts argue, observers have cited, several sources | Ghi tên người hoặc tài liệu và năm. Số nguồn nói ra phải bằng số nguồn trích |
| ND5 | "Như" hoặc "such as" trước một danh sách đã đầy đủ | các loại da như da dầu, da khô, da hỗn hợp, da thường (khi chỉ có đúng 4 loại) | Viết "4 loại da: ..." |
| ND6 | Khuôn kết "thách thức và triển vọng" | Mặc dù còn nhiều thách thức..., triển vọng trong tương lai là rất lớn; Despite these challenges; mục Future Outlook | Hạn chế được viết, nhưng phải nêu lỗi gì, đo được bao nhiêu, sửa bằng cách nào |
| ND7 | Khoe độ phủ, khoe được nhắc đến | được nhiều báo đưa tin, nhận được sự quan tâm rộng rãi; featured in, independent coverage, active social media presence | Trích đúng bài báo và nội dung bài đó nói gì |
| ND8 | Công thức "hồ sơ ghi nhận X là..." | Cơ sở dữ liệu ghi nhận sản phẩm là...; records identify, is listed in | Nêu thẳng sự thật kèm trích dẫn |
| ND9 | Mục tiêu đề ghép "X và Y" cho đẹp | Giải thưởng và ghi nhận, Thách thức và di sản; Awards and recognition | Mỗi mục một chủ đề. Không có nội dung thì không tạo mục |

Ví dụ sửa ND1 và ND2 (số liệu chỉ để minh họa):

| Sai | Đúng |
| --- | --- |
| Tính năng soi da đóng vai trò then chốt, góp phần nâng tầm trải nghiệm mua sắm. | Tính năng soi da trả kết quả sau 3 giây và gợi ý 5 sản phẩm theo loại da. |
| Dự án đánh dấu bước ngoặt trong việc ứng dụng AI vào ngành làm đẹp. | Dự án dùng mô hình phân loại ảnh để đoán loại da từ ảnh chụp khuôn mặt. |

## TV: Từ vựng

Từ ở bảng A bị cấm tuyệt đối. Từ ở bảng B được dùng tối đa 1 lần cho mỗi 500 từ, và không được có 2 từ bảng B trong cùng một câu.

### Bảng A: cấm tuyệt đối

| Tiếng Anh | Tiếng Việt tương đương | Viết thay bằng |
| --- | --- | --- |
| delve, deep dive | đi sâu vào, khám phá sâu | tìm hiểu, phân tích, hoặc bỏ hẳn |
| tapestry, landscape (nghĩa bóng) | bức tranh toàn cảnh, bức tranh đa sắc màu | gọi đúng tên đối tượng |
| testament, indelible mark | minh chứng, dấu ấn khó phai | nêu kết quả cụ thể |
| pivotal, crucial role | then chốt, vai trò quan trọng | nói nó làm gì |
| vibrant, rich, diverse array | sôi động, đa dạng và phong phú | nêu số lượng, nêu tên |
| boasts (nghĩa "có") | tự hào sở hữu, sở hữu | có |
| nestled, in the heart of | tọa lạc giữa lòng, nằm ở trung tâm | ở, tại |
| groundbreaking, renowned | đột phá, tiên phong, nổi tiếng, hàng đầu | nêu điểm khác biệt đo được |
| meticulous(ly), intricate | tỉ mỉ, tinh tế, phức tạp đan xen | mô tả quy trình thật |
| interplay, multifaceted | sự giao thoa, đa chiều, nhiều khía cạnh | nêu từng yếu tố |
| garner, bolster | thu hút được, củng cố | nhận được, tăng |
| showcase, underscore (động từ) | phô diễn, làm nổi bật, nhấn mạnh | cho thấy, hoặc bỏ |
| leverage | tận dụng, khai thác tối đa | dùng |
| seamless, elevate | liền mạch, nâng tầm, thăng hạng | mô tả bước nào nhanh hơn, bao nhiêu |
| journey, unlock | hành trình, mở khóa tiềm năng | quá trình, giúp làm được |
| (không có) | hơn bao giờ hết, không thể phủ nhận, ngày càng trở nên | bỏ |

### Bảng B: giới hạn tần suất

additionally, crucial, key, enhance, foster, robust, valuable, highlight, align with, emphasize, enduring, ensure, practical, prioritize, steady, clearer, dependable, matters, quietly, universally, challenge, echoed, causal, empirical, correlate; đảm bảo, góp phần, thúc đẩy, nâng cao, tối ưu, hiệu quả, toàn diện, vượt trội, quan trọng, đáng kể, hệ sinh thái, giải pháp.

### Quy tắc từ vựng

| Mã | Quy tắc |
| --- | --- |
| TV1 | Không dùng từ bảng A. |
| TV2 | Từ bảng B: tối đa 1 lần mỗi 500 từ, không 2 từ trong một câu. |
| TV3 | Không mở đầu câu bằng: Moreover, Furthermore, Additionally, Notably, Importantly, Ultimately, Overall; Ngoài ra, Bên cạnh đó, Hơn nữa, Thêm vào đó, Đáng chú ý, Đặc biệt, Không những thế, Quan trọng hơn, Điều này cho thấy. |
| TV4 | Từ nối đầu câu chỉ được dùng "Vì vậy", "Do đó", "Nhưng", "Tuy nhiên" (hoặc So, But, However), khi quan hệ nhân quả hay đối lập là thật. Tối đa 1 lần mỗi đoạn. |
| TV5 | Chọn từ đơn giản: "dùng" thay "sử dụng", "tận dụng"; "có" thay "sở hữu"; "là" thay "đóng vai trò là"; use thay utilize; has thay boasts. |
| TV6 | Gọi một đối tượng bằng một tên duy nhất trong cả văn bản. Đã gọi "mô hình" thì không đổi sang "hệ thống AI", "giải pháp", "công cụ thông minh" để tránh lặp từ. |

## CA: Cấu trúc câu

| Mã | Cấm | Ví dụ vi phạm | Viết thay bằng |
| --- | --- | --- | --- |
| CA1 | Song song phủ định | không chỉ... mà còn; không phải X, mà là Y; X chứ không phải Y; không..., không..., chỉ...; Not only... but also; It's not X, it's Y; Y rather than X | Câu khẳng định trực tiếp: "Ứng dụng gợi ý sản phẩm và tính giá giao hàng." |
| CA2 | Bộ ba theo phản xạ | nhanh chóng, chính xác và hiệu quả; an toàn, lành tính và dịu nhẹ | Chỉ liệt kê đủ số mục có thật. Nếu đúng là 3 mục thì được, nhưng tối đa 1 bộ ba mỗi đoạn |
| CA3 | Né động từ "là", "có" | đóng vai trò là, được xem như là, đóng vai trò như; serves as, stands as, functions as, represents, features | "là", "có"; is, has |
| CA4 | Mở đầu định nghĩa bằng công thức | X đề cập đến..., X là một thuật ngữ dùng để chỉ...; X refers to... | Định nghĩa thẳng: "Da dầu là da tiết nhiều bã nhờn ở vùng chữ T." |
| CA5 | Câu đều nhịp | Cả đoạn gồm các câu dài 12 đến 20 từ, cùng cấu trúc chủ ngữ + động từ + bổ ngữ | Đoạn từ 4 câu trở lên phải có ít nhất 1 câu dưới 8 từ hoặc trên 25 từ |
| CA6 | Ba câu liền nhau mở đầu giống nhau | Hệ thống..., Hệ thống..., Hệ thống... | Đổi chủ ngữ hoặc gộp câu |

## TB: Dấu câu và trình bày

| Mã | Quy tắc |
| --- | --- |
| TB1 | Cấm dấu gạch ngang dài (—) trong mọi văn bản. Dấu gạch ngang có cách hai bên ( – ) dùng thay dấu phẩy, ngoặc đơn hay dấu hai chấm cũng bị cấm. Trong báo cáo Word, khoảng số viết bằng dấu gạch nối thường, không cách (10-20, 2020-2024), như người viết gõ trên bàn phím; "–" chỉ còn trong số trang của tài liệu tham khảo. |
| TB2 | Trong báo cáo Word dùng ngoặc kép cong (“…”) như người viết gõ trong Word, thống nhất cả file, không trộn với ngoặc thẳng ("). Ngoặc thẳng chỉ dùng trong mã nguồn, Markdown và chat. |
| TB3 | Không in đậm giữa câu để nhấn mạnh. In đậm chỉ dùng cho tiêu đề và cho thuật ngữ ở lần định nghĩa đầu tiên. |
| TB4 | Cấm danh sách mà mỗi dòng mở đầu bằng cụm in đậm và dấu hai chấm. Viết thành đoạn văn hoặc thành bảng. |
| TB5 | Cấm emoji trong mọi văn bản trang trọng: tiêu đề, gạch đầu dòng, lời chào, lời kết. |
| TB6 | Tiêu đề chỉ viết hoa chữ đầu và tên riêng. Cấm kiểu "Kết Quả Huấn Luyện Mô Hình"; tiếng Anh cấm Title Case. Chỉ một tiêu đề cấp 1, các cấp dưới theo đúng thứ tự. |
| TB7 | Cấm ký hiệu Markdown lọt vào Word hoặc trang web: \*\*, ##, ---, \`\`\`, [chữ](link). Cấm mã lạ: oaicite, contentReference, turn0search, 【 】. |
| TB8 | Phần lập luận viết thành đoạn văn. Gạch đầu dòng chỉ dùng cho các mục song song thật sự (danh sách file, bước cài đặt). |
| TB9 | Không chèn đường kẻ ngang phân cách giữa các mục. |

## GD: Giọng điệu

| Mã | Cấm | Ví dụ vi phạm | Viết thay bằng |
| --- | --- | --- | --- |
| GD1 | Lời chatbot sót lại | Chắc chắn rồi!, Dưới đây là..., Hy vọng thông tin này hữu ích, Nếu bạn cần thêm..., Bạn hoàn toàn đúng; Certainly!, I hope this helps, Would you like..., Let me know | Xóa. Kiểm tra kỹ câu đầu và câu cuối văn bản |
| GD2 | Rào đón về nguồn tin | thông tin cụ thể còn hạn chế, chưa có nhiều tài liệu công bố, dựa trên thông tin hiện có, nên được xem là... thay vì..., điều này tự nó chưa chứng minh...; based on available information, not publicly available | Không có dữ liệu thì không viết về điểm đó, hoặc ghi một câu "Chưa đo X." |
| GD3 | Lời dạy đời | Điều quan trọng cần lưu ý là, Cần nhớ rằng; It's important to note, It's crucial to remember | Nói thẳng nội dung cần lưu ý |
| GD4 | Nhắc đến AI, mốc kiến thức, lời từ chối | Là một mô hình ngôn ngữ, tính đến lần cập nhật cuối, Tôi không thể...; As an AI language model, as of my last knowledge update | Xóa |
| GD5 | Câu tổng kết lặp ý | Tóm lại, Nhìn chung, Có thể thấy rằng, Như vậy có thể khẳng định; In conclusion, In summary, Overall | Bỏ câu đó. Chương Kết luận theo mẫu của trường vẫn giữ, nhưng chỉ nêu kết quả có số liệu và việc còn dang dở, không chép lại mở bài |
| GD6 | Giọng quảng cáo trong văn bản phân tích | điểm đến lý tưởng, mang đến trải nghiệm tuyệt vời, đẳng cấp, chất lượng vượt trội, sản phẩm hoàn hảo | Mô tả thành phần, dung tích, giá, công dụng đã được kiểm chứng |
| GD7 | Giọng nhân viên chăm sóc khách hàng khi trả lời góp ý | Tôi đã xem xét kỹ lưỡng, Xin lỗi vì bất kỳ bất tiện nào có thể đã gây ra, Nếu còn vấn đề gì xin hãy chỉ ra | Nói đã sửa gì, ở đâu |
| GD8 | Ghi chú sửa và commit message chung chung | đã tinh chỉnh, nâng cao chất lượng, tối ưu, đảm bảo tuân thủ, cải thiện tính mạch lạc, giữ nguyên ý chính; refined, enhanced, streamlined, ensured compliance, preserved | Viết sửa gì, ở file nào, vì sao: "Sửa lỗi tính sai phí ship khi giỏ hàng trống" |

## TD: Trích dẫn và nguồn

| Mã | Quy tắc |
| --- | --- |
| TD1 | Mọi nguồn phải do chính người viết mở ra đọc. Link chết thì tìm bản lưu trên Internet Archive. Không có bản lưu thì bỏ nguồn đó. |
| TD2 | DOI phải dẫn đúng bài được trích. ISBN phải hợp lệ. Tên tác giả, năm, tên tạp chí phải khớp trang gốc. |
| TD3 | Trích sách phải có số trang. |
| TD4 | Xóa tham số theo dõi trong URL: utm_source=chatgpt.com, utm_source=openai, utm_source=copilot.com, referrer=grok.com. |
| TD5 | Cấm chỗ trống mẫu chưa điền: [Tên tác giả], [Năm], 2025-XX-XX, INSERT_URL_HERE, example.com, (Thêm link vào đây). |
| TD6 | Mỗi tài liệu trong danh mục tham khảo phải được trích ít nhất một lần trong bài. Mỗi trích dẫn trong bài phải có mặt trong danh mục. |
| TD7 | Ngày truy cập là ngày bạn thật sự mở trang. |

## Checklist trước khi nộp

Dùng Ctrl+F tìm từng mục dưới đây. Mỗi kết quả tìm thấy phải sửa hoặc thuộc một trong hai ngoại lệ ở đầu tài liệu.

- [ ] Dấu câu: —, " – ", ngoặc thẳng lẫn trong báo cáo Word (TB1, TB2)
- [ ] Markdown và mã lạ: \*\*, ##, ---, \`\`\`, oaicite, turn0search, 【 (TB7)
- [ ] Nguồn: utm_, referrer=, example.com, XX, INSERT, [ (TD4, TD5)
- [ ] Lời chatbot: Dưới đây là, Hy vọng, Nếu bạn cần, Chắc chắn rồi, mô hình ngôn ngữ (GD1, GD4)
- [ ] Từ nối đầu câu: Ngoài ra, Bên cạnh đó, Hơn nữa, Đặc biệt, Đáng chú ý, Tóm lại, Nhìn chung (TV3, GD5)
- [ ] Song song phủ định: không chỉ, mà còn, không phải, chứ không phải (CA1)
- [ ] Thổi phồng: then chốt, minh chứng, bước ngoặt, dấu ấn, nâng tầm, góp phần, vai trò (ND1, ND2)
- [ ] Từng từ trong bảng A, rồi đếm số lần dùng từ bảng B (TV1, TV2)
- [ ] Đọc từng đoạn: mỗi câu khẳng định đều có số liệu, tên hoặc nguồn (ND)
- [ ] Đọc to một lượt: câu nào không ai nói thành tiếng như vậy thì viết lại (CA5)
- [ ] Mở từng link trong danh mục tham khảo và đối chiếu tác giả, năm (TD1, TD2)
