# AuraFlow — Hình nền động & Đổi màu cho web AI

Tiện ích giúp bạn đặt **video hoặc ảnh nền** cho **ChatGPT, Gemini, Claude** (và các trang web khác), kèm hiệu ứng kính mờ và tự động phối màu theo hình nền.

![Demo AuraFlow](assets/demo.gif)

## Tính năng chính

- **Đặt nền dễ dàng:** Chọn video (`.mp4`, `.webm`), ảnh/GIF từ máy tính hoặc dán link trực tiếp.
- **Tự động phối màu:** Tự lấy màu đẹp từ hình nền để chỉnh màu nút, viền và khung chat — hoặc tự chỉnh màu theo ý thích.
- **Bật / tắt theo từng trang:** Mặc định hỗ trợ sẵn ChatGPT, Gemini, Claude, DeepSeek, Perplexity, Grok, Copilot, Poe và cho phép thêm bất kỳ trang web nào khác.
- **Lưu & chia sẻ theme:** Tạo theme trống, lưu nhiều bộ giao diện khác nhau và xuất/nhập file `.json` để dùng trên máy khác.
- **Nhẹ máy:** Tự tạm dừng video khi chuyển sang tab khác, kèm nút **Mượt** để giảm tải GPU/CPU riêng cho từng trang nếu cần.

## Cách cài đặt

1. Tải mã nguồn về máy:
   - Bấm nút **Code → Download ZIP** trên GitHub rồi giải nén.
   - Hoặc dùng lệnh:
     ```bash
     git clone https://github.com/GiaHuy-2546/GGExtension_LivelyWallper4Chatbot.git
     ```
2. Mở trình duyệt và vào trang quản lý tiện ích:
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`
3. Bật **Developer mode** (Chế độ dành cho nhà phát triển) ở góc trên bên phải.
4. Bấm **Load unpacked** (Tải tiện ích đã giải nén) và chọn thư mục vừa giải nén (thư mục có chứa file `manifest.json`).
5. Ghim biểu tượng **AuraFlow** lên thanh công cụ, mở ChatGPT / Gemini / Claude và bấm **Studio ↗** để chọn hình nền.

## Mẹo dùng mượt hơn

- Nên dùng video **720p–1080p** (30fps) hoặc ảnh tĩnh để tiết kiệm pin.
- Nếu trang nào cảm thấy hơi giật khi cuộn, mở Popup và bật nút **Mượt** cho riêng trang đó.
