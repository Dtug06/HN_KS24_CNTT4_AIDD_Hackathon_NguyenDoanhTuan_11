# EventTix · Exam 11
- Từ eventtix-orders, dùng JDK 17 và MySQL 8. Chỉ nạp database/init.sql vào instance riêng khi backend dừng vì script xoá eventtix_db. Cấu hình kết nối cục bộ, giữ EVENTTIX_TODAY=2026-12-19. Không đọc hoặc stage .env.
- backend: .\gradlew.bat test rồi .\gradlew.bat bootRun (8080). Kiểm tra GET /api/health. frontend: npm ci, npm run build, npm run dev (5173, proxy /api). Node 18+.
- Controller nhận JSON, service quyết định trạng thái và VND, JPA giữ dữ liệu. Khoá khi ghi và gói cập nhật cùng lịch sử trong một transaction. Tên mới bằng tiếng Anh. Lỗi chỉ có error, dùng 400/404/409 theo docs/SPEC.md.
- Không thay init.sql, sample-agent.diff hoặc ghi cứng dữ liệu mẫu trong ứng dụng. Mỗi bước kiểm tra git diff --cached --name-only, loại build, .gradle, node_modules, dist, bí mật.
- Hoàn tất khi đã kiểm tra cả API lỗi và thành công trên MySQL, mở lại lịch sử, thử giao diện và console, build, ghi kết quả thật vào submission.md, kiểm tra diff từ baseline và git status.
