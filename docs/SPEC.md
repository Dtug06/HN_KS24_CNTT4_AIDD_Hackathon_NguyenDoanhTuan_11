# Hợp đồng Exam 11
Nguồn PDF §3–5. API dưới /api. TODAY theo cấu hình. Lỗi JSON { "error": "..." }, 400 dữ liệu, 404 thiếu bản ghi, 409 xung đột. Số tiền nguyên VND, giả định làm tròn gần nhất từng vé giảm và số giảm của đơn, nửa đồng làm tròn lên. Không đổi dữ liệu mẫu, không dựng ngày lịch sử cũ khi seed chỉ có tổng. Không xử lý cổng tiền thật, tài khoản hay thay đổi sự kiện.

|ID / điểm|Hợp đồng và biên|Kiểm chứng và vị trí kết quả dự kiến|
|---|---|---|
|A1 §4.1 /10|GET orders, lọc status và ticketType STANDARD/VIP trước khi sắp id tăng và cắt trang. page nguyên ≥1 mặc định 1, size 1–50 mặc định 10. Sai trả 400. orders, page, size, totalItems, totalPages làm tròn lên, quá trang 200 rỗng. POST orders/{id}/cancel trả order, PENDING còn ≥3 ngày chuyển CANCELLED tại chỗ giải phóng vé. Ngoại lệ A3.|size=5 trang 5 và 6, VIP PAID, 0, sai loại, huỷ #1/#5, 404, lọc và nút từng dòng. Phiếu §2|
|A2 §4.2 /18|POST orders/{id}/add-tickets nhận addedTickets nguyên 1–6. Chỉ PENDING, ngày > TODAY, addCount <2. Tổng PENDING+PAID cùng event và loại kể cả đơn hiện tại cộng số mới ≤ sức chứa. Hai vé đầu mỗi lần nguyên giá, còn lại 85%. Tăng quantity, addCount, addedFee, giữ ticketAmount. Ghi ticket_additions FK đơn, trước/sau, số thêm, phí, ngày cùng giao dịch. Trả order, fee, history tăng theo id. GET orders/{id} trả order, history.|#7 +4, #8 +2 rồi +1, #9, #13, tải lại, kiểm tra DB và lỗi không đổi đơn. Phiếu §3|
|A3 §4.3 /17|POST orders/{id}/pay chỉ PENDING ngày ≥ TODAY. discountCode thiếu/trống giảm 0, TIX10 chính xác khi quantity ≥2 giảm min(10% × (ticketAmount + addedFee),150000), khác trả 400. Lưu mã, discount, finalAmount sau giảm, paidDate TODAY, PAID và trả order. GET orders/report?from=…&to=… ngày yyyy-MM-dd thật, đủ và có thứ tự. Lọc PAID theo paidDate hai đầu đóng, paidOrders, discountedOrders (discount>0), usagePercent gần nhất hoặc 0, revenue tổng finalAmount.|#20, #7, #13, #3, ngày sai, khoảng trống và 2/3. Form mã, khoảng ngày và kết quả. Phiếu §4|
|A4 /10|Giữ GET events, POST orders tạo 1–6 vé, khoá sự kiện khi tạo/thêm để tránh vượt chỗ. React đọc lại sau ghi, hiển thị lỗi, trống và đang tải.|API, browser, reload, Gradle, build §6|
|B /15, C /30|§4.4 ba lỗi, §4.5 hồ sơ trước code, chứng cứ, lịch sử sạch.|Phiếu §1–6, PLAN|

## A3 · Quyết định hoàn vé
Khách PAID có được trả vé khi ban tổ chức đổi giờ không? Có, nếu rescheduled và eventDate > TODAY. Miễn mốc ba ngày vì thay đổi từ phía tổ chức. Chuyển CANCELLED, refundAmount = finalAmount, giữ chứng từ gốc và loại khỏi báo cáo. Ví dụ #3 hoàn 800000, huỷ lần hai trả 409. Còn một ngày vẫn hoàn, đúng ngày từ chối. PENDING giữ quy tắc A1.

## Đối chiếu sau kiểm thử
A1–A4 PASS theo các phép kiểm trên seed và fixture trong submission.md §2–4, §6. B đã đối chiếu ba lỗi tại §5. C có lịch sử và bằng chứng tại §1, §6. Việc người thi tự kiểm, nộp link và kết quả chấm trên dữ liệu riêng của giảng viên chưa xác minh.
