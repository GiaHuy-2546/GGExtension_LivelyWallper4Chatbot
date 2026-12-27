# AuraFlow — Video Wallpaper & Auto Theme Extension

Tiện ích trình duyệt (Chrome / Edge / Brave / Cốc Cốc — chuẩn **Manifest V3**) giúp đặt **Video / Ảnh Wallpaper** làm nền cho **Gemini, ChatGPT, Claude**, các trang web AI phổ biến khác và bất kỳ trang web nào bạn muốn, đi kèm khả năng **tự động phối màu theme theo video** hoặc **tùy chỉnh thủ công** và **lưu / xuất / nhập bộ theme**.

## Tính năng chính

1. **Bật / tắt độc lập cho từng trang web:**
   - **Mặc định BẬT** cho các web AI phổ biến: Google Gemini, ChatGPT, Claude, DeepSeek, Perplexity, Grok, Google AI Studio, Microsoft Copilot, Poe.
   - Bật/tắt nhanh cho trang đang mở ngay trong Popup, hoặc gán **Theme riêng biệt** cho từng trang web.
   - Thêm bất kỳ tên miền tùy chỉnh nào khác (`github.com`, `notion.so`, ...).
2. **Nền Video Wallpaper mượt mà & vượt CSP an toàn:**
   - Hỗ trợ chọn trực tiếp file video (`.mp4`, `.webm`, `.mov`), ảnh/GIF (`.png`, `.jpg`, `.webp`, `.gif`), hoặc dán URL trực tiếp.
   - Lưu file video cục bộ trên máy bằng `IndexedDB` (`unlimitedStorage`) và phát trong extension-origin iframe nên không bị CSP của Gemini/ChatGPT/Claude chặn.
   - Tự tạm dừng video khi chuyển tab để tiết kiệm CPU/GPU/pin.
3. **Chế độ Theme Tự Động (Auto Theme):**
   - Tự động trích xuất bảng màu chủ đạo từ nhiều khung hình của video/ảnh và phối lại màu nhấn, màu kính nền, màu viền, bong bóng chat hài hòa & dễ đọc.
   - Tùy chọn **Đồng bộ màu động theo từng cảnh video (Live Sync)** để giao diện chuyển tông mượt mà theo cảnh phim.
4. **Chế độ Chỉnh Thủ Công (Manual Theme):**
   - Tự do chọn màu nhấn chính/phụ, màu kính nền, viền, bong bóng chat, chữ chính, chế độ kính tối/sáng.
   - Thanh kéo chỉnh độ mờ kính (Blur), độ đục khung chat/sidebar, độ tối lớp phủ nền (Dim), độ sáng, độ bão hòa và tốc độ phát video.
5. **Kho Theme Custom + Xuất / Nhập sang máy khác:**
   - Lưu không giới hạn các bộ theme custom, chuyển đổi bằng 1 cú click.
   - Xuất / nhập file `.json` (có tùy chọn nhúng kèm file media nền ≤ 15MB) để mang sang trình duyệt hoặc máy tính khác.

## Cách cài đặt vào Chrome / Edge

1. Tải mã nguồn về máy:
   - Clone repo:
     ```bash
     git clone https://github.com/GiaHuy-2546/GGExtension_LivelyWallper4Chatbot.git
     ```
   - Hoặc bấm **Code → Download ZIP** trên GitHub rồi giải nén.
2. Mở trình duyệt và truy cập:
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`
3. Bật **Developer mode** (Chế độ dành cho nhà phát triển) ở góc trên bên phải.
4. Bấm **Load unpacked** (Tải tiện ích đã giải nén) và chọn thư mục mã nguồn vừa tải về (thư mục chứa file `manifest.json`).
5. Ghim biểu tượng **AuraFlow** lên thanh công cụ, mở thử `gemini.google.com`, `chatgpt.com` hoặc `claude.ai`, rồi bấm **Studio ↗** để tải video wallpaper lên và trải nghiệm!
