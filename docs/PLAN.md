# Kế hoạch và nhật ký
1. C (30) và B (15) · giữ baseline, chốt SPEC và đọc diff trước code. Kiểm tra lịch sử và ba phản ví dụ ở phiếu §5.
2. A1–3 (45) · chạy ca API trên seed riêng để thấy lỗi, sửa phân trang và khoá, thêm lịch sử, thanh toán, báo cáo. Chạy gradlew test, bootRun rồi so HTTP, DB và các biên trong SPEC.
3. A4 (10) · nối React theo hợp đồng, npm run build, thử thao tác qua Vite và tải lại, kiểm tra console.
4. Đối chiếu phiếu và git log --oneline, git diff --stat 12a78c8 HEAD, git status. Người thi tự chạy kiểm chứng và nộp link.

## Nhật ký
- AGENT · Baseline 12a78c8, MySQL riêng 33317 có 22 đơn. Đã đọc diff, nhận diện chia nguyên, lấy Optional rỗng và giảm phí một vé duy nhất. Không áp dụng diff.
- HUMAN · Nguyễn Doanh Tuấn xác nhận dùng Codex, chọn hoàn toàn bộ thực trả trước ngày sự kiện đổi giờ. Chưa ghi nhận tự kiểm chứng.
- EVIDENCE · Bản gốc node checks/api.mjs --baseline trả trang 4 cho page=5 và 500 cho page=0. Sau sửa, Gradle 13/13 và HTTP 67/67. Hai yêu cầu đồng thời mua 2 VIP sự kiện 4 trả 201 và 409, SQL đếm 4/4 chỗ.
- AGENT · 2631975 đã qua kiểm thử. Chrome qua Vite tạo #26, thêm và trả tiền #5, huỷ #4, xem lịch sử sau tải lại, báo cáo, không có lỗi console. Hai fixture đổi giờ cách 1/0 ngày trả lần lượt 200/409. Build Vite thành công.
- EVIDENCE · 5385d86, Vite 32 modules, 404 ms. Phiếu §2–6 chứa kết quả. Khôi phục 22 đơn trên MySQL riêng và kiểm lại trang 5, VIP PAID qua Chrome. Người thi đã cho phép push nếu repo trống, chưa nộp trên hệ thống thi.
