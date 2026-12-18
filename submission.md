# PHIẾU NỘP BÀI – HACKATHON 01

- **Mã đề** 11 · EventTix
- **Họ và tên** Nguyễn Doanh Tuấn
- **Lớp** CNTT4
- **GitHub** [Dtug06/HN_KS24_CNTT4_AIDD_Hackathon_NguyenDoanhTuan_11](https://github.com/Dtug06/HN_KS24_CNTT4_AIDD_Hackathon_NguyenDoanhTuan_11)
- **Môi trường** Windows · Java 17.0.18 · Node.js 22.18.0 · MySQL 8.0.44 · Gradle Wrapper 8.10.2

## 1. Chuẩn bị và cách kiểm tra

[Quy ước](AGENTS.md), [đặc tả](docs/SPEC.md) mục A3 · Quyết định hoàn vé, [kế hoạch và nhật ký](docs/PLAN.md). Commit 00def58 trước phần triển khai. Người thi chọn hoàn toàn bộ thực trả trước ngày diễn ra nếu đổi giờ. Codex thực hiện triển khai và các phép kiểm dưới đây. Kết quả tự kiểm của người thi chưa được ghi nhận.

Chạy theo AGENTS.md với JDK 17, Node 18+ và MySQL 8 riêng. Sau khi clone, tạo cấu hình kết nối cục bộ theo .env.example hoặc cấp DB_URL, DB_USERNAME, DB_PASSWORD qua môi trường. Không đưa mật khẩu vào Git. Nạp database/init.sql khi backend dừng, chỉ trên máy chủ thử nghiệm vì script xoá eventtix_db. Hibernate tạo bảng lịch sử khi khởi động. Phiên kiểm tra dùng cổng DB riêng 33317, web 5173 và API 8080.

Từ gốc repo, chạy **một lần** trên seed mới 6 sự kiện, 22 đơn. Lệnh thay đổi dữ liệu. Các mục 2–4 theo đúng thứ tự của cùng một lượt chạy. [Script](checks/api.mjs) ghi giá trị kỳ vọng trong từng lời gọi, so sánh mã HTTP và các trường được chọn. Đường dẫn tương đối với http://localhost:8080/api/. ids là các id của orders, changes gồm số trước, sau, số thêm, phí, ngày. PASS ở ca lỗi yêu cầu JSON chỉ có trường error với nội dung khác rỗng.

~~~shell
node checks/api.mjs --seed-test
~~~

## 2. Bằng chứng 4.1 · Phân trang, lọc và huỷ

Trước sửa, trang 5 trả [16,17,18,19,20], page=0 trả 500. Sau sửa, kiểm tra cả mốc 3 ngày (#1) và 2 ngày (#5).

~~~text
GET health  => 200 {"today":"2026-12-19"} PASS
GET orders  => 200 {"totalPages":3,"totalItems":22,"size":10,"page":1} PASS
GET orders?page=5&size=5  => 200 {"ids":[21,22],"page":5,"totalPages":5} PASS
GET orders?page=6&size=5  => 200 {"ids":[],"page":6} PASS
GET orders?ticketType=VIP&status=PAID  => 200 {"ids":[10,14,15,17],"totalItems":4} PASS
GET orders?ticketType=VIP&status=PAID&page=2&size=3  => 200 {"ids":[17],"totalPages":2} PASS
GET orders?page=0  => 400 {"error":"Expected a positive page or size"} PASS
GET orders?page=1.2  => 400 {"error":"Expected a positive page or size"} PASS
GET orders?size=0  => 400 {"error":"Expected a positive page or size"} PASS
GET orders?size=51  => 400 {"error":"size must be 1-50"} PASS
GET orders?size=x  => 400 {"error":"Expected a positive page or size"} PASS
GET orders?ticketType=vip  => 400 {"error":"ticketType must be STANDARD or VIP"} PASS
GET orders?status=BAD  => 400 {"error":"Invalid status filter"} PASS
POST orders/5/cancel {} => 409 {"error":"Cancellation requires a pending order at least 3 days ahead or an eligible refund"} PASS
POST orders/9999/cancel {} => 404 {"error":"Order not found"} PASS
POST orders/10/cancel {} => 409 {"error":"Cancellation requires a pending order at least 3 days ahead or an eligible refund"} PASS
POST orders/1/cancel {} => 200 {"status":"CANCELLED"} PASS
GET orders/1  => 200 {"id":1,"status":"CANCELLED"} PASS
POST orders/1/cancel {} => 409 {"error":"Cancellation requires a pending order at least 3 days ahead or an eligible refund"} PASS
~~~

## 3. Bằng chứng 4.2 · Thêm vé và lịch sử

#8 còn một chỗ VIP. Sau khi thử vượt chỗ, đọc lại trước khi thử vừa đủ. #7 ban đầu 6 vé, thêm hai lần độc lập.

~~~text
POST orders/7/add-tickets {"addedTickets":0} => 400 {"error":"addedTickets must be 1-6"} PASS
POST orders/7/add-tickets {"addedTickets":7} => 400 {"error":"addedTickets must be 1-6"} PASS
POST orders/7/add-tickets {"addedTickets":1.2} => 400 {"error":"Invalid request data"} PASS
POST orders/7/add-tickets {"addedTickets":"2"} => 400 {"error":"Invalid request data"} PASS
POST orders/7/add-tickets {"addedTickets":null} => 400 {"error":"addedTickets must be 1-6"} PASS
POST orders/7/add-tickets {} => 400 {"error":"addedTickets must be 1-6"} PASS
POST orders/1/add-tickets {"addedTickets":1} => 409 {"error":"Order must be PENDING"} PASS
POST orders/10/add-tickets {"addedTickets":1} => 409 {"error":"Order must be PENDING"} PASS
POST orders/9/add-tickets {"addedTickets":1} => 409 {"error":"Maximum two additions"} PASS
POST orders/13/add-tickets {"addedTickets":1} => 409 {"error":"Tickets can only be added before the event date"} PASS
POST orders/11/add-tickets {"addedTickets":1} => 409 {"error":"Tickets can only be added before the event date"} PASS
POST orders/9999/add-tickets {"addedTickets":1} => 404 {"error":"Order not found"} PASS
POST orders/8/add-tickets {"addedTickets":2} => 409 {"error":"Not enough seats for this ticket type"} PASS
GET orders/8  => 200 {"quantity":3,"addCount":0,"addedFee":0,"changes":[]} PASS
POST orders/8/add-tickets {"addedTickets":1} => 200 {"fee":1200000,"quantity":4} PASS
POST orders/7/add-tickets {"addedTickets":4} => 200 {"quantity":10,"fee":1850000,"addCount":1} PASS
POST orders/7/add-tickets {"addedTickets":2} => 200 {"quantity":12,"fee":1000000,"addedFee":2850000,"addCount":2} PASS
POST orders/7/add-tickets {"addedTickets":1} => 409 {"error":"Maximum two additions"} PASS
GET orders/7  => 200 {"changes":[[6,10,4,1850000,"2026-12-19"],[10,12,2,1000000,"2026-12-19"]]} PASS
POST orders/4/add-tickets {"addedTickets":2} => 200 {"quantity":5,"fee":1800000} PASS
~~~

Truy vấn MySQL sau lượt HTTP, trước khi thử giao diện.

~~~sql
select order_id, old_quantity,new_quantity,fee,created_at from ticket_additions order by id;
~~~
~~~text
order_id old_quantity new_quantity fee     created_at
8        3            4            1200000 2026-12-19
7        6            10           1850000 2026-12-19
7        10           12           1000000 2026-12-19
4        3            5            1800000 2026-12-19
~~~

## 4. Bằng chứng 4.3 · Thanh toán, hoàn và báo cáo

Báo cáo đầu tiên lấy trước khi hoàn #3. Báo cáo ngày 15 kiểm tra loại #3 sau khi hoàn. #7 và #8 đã thêm vé ở mục 3.

~~~text
GET orders/report?from=2026-12-14&to=2026-12-16  => 200 {"paidOrders":3,"discountedOrders":2,"usagePercent":67,"revenue":3860000} PASS
GET orders/report?from=2026-12-01&to=2026-12-01  => 200 {"paidOrders":0,"discountedOrders":0,"usagePercent":0,"revenue":0} PASS
GET orders/report?  => 400 {"error":"Both dates must be valid yyyy-MM-dd"} PASS
GET orders/report?from=2026-12-01  => 400 {"error":"Both dates must be valid yyyy-MM-dd"} PASS
GET orders/report?from=2026-02-29&to=2026-12-01  => 400 {"error":"Both dates must be valid yyyy-MM-dd"} PASS
GET orders/report?from=2026-12-02&to=2026-12-01  => 400 {"error":"from must not exceed to"} PASS
POST orders/20/pay {"discountCode":"tix10"} => 400 {"error":"Only TIX10 for at least two tickets is valid"} PASS
POST orders/13/pay {"discountCode":"TIX10"} => 400 {"error":"Only TIX10 for at least two tickets is valid"} PASS
POST orders/1/pay {"discountCode":""} => 409 {"error":"Order must be PENDING"} PASS
POST orders/11/pay {"discountCode":""} => 409 {"error":"Event has ended"} PASS
POST orders/10/pay {"discountCode":""} => 409 {"error":"Order must be PENDING"} PASS
POST orders/9999/pay {"discountCode":""} => 404 {"error":"Order not found"} PASS
POST orders/8/pay {} => 200 {"status":"PAID","discount":0,"finalAmount":4800000,"paidDate":"2026-12-19"} PASS
POST orders/13/pay {"discountCode":""} => 200 {"status":"PAID","finalAmount":350000} PASS
POST orders/20/pay {"discountCode":"TIX10"} => 200 {"discountCode":"TIX10","discount":80000,"finalAmount":720000} PASS
POST orders/7/pay {"discountCode":"TIX10"} => 200 {"discount":150000,"finalAmount":5700000} PASS
POST orders/7/pay {"discountCode":""} => 409 {"error":"Order must be PENDING"} PASS
POST orders/7/add-tickets {"addedTickets":1} => 409 {"error":"Order must be PENDING"} PASS
POST orders/7/cancel {} => 409 {"error":"Cancellation requires a pending order at least 3 days ahead or an eligible refund"} PASS
POST orders/3/cancel {} => 200 {"status":"CANCELLED","refundAmount":800000} PASS
POST orders/3/cancel {} => 409 {"error":"Cancellation requires a pending order at least 3 days ahead or an eligible refund"} PASS
GET orders/report?from=2026-12-15&to=2026-12-15  => 200 {"paidOrders":0,"revenue":0} PASS
GET orders/report?from=2026-12-19&to=2026-12-19  => 200 {"paidOrders":4,"discountedOrders":2,"usagePercent":50,"revenue":11570000} PASS
~~~

Sau kiểm tra giao diện, tạo riêng hai sự kiện đổi giờ vào 20 và 19/12/2026, giá STANDARD 123455. Tạo mỗi đơn 2 vé, thanh toán TIX10 rồi huỷ. Kết quả HTTP theo thứ tự mã, id, trạng thái, thực trả, hoàn hoặc lỗi.

~~~text
/27/pay    200 27 PAID      222219 0
/27/cancel 200 27 CANCELLED 222219 222219
/28/pay    200 28 PAID      222219 0
/28/cancel 409 Cancellation requires a pending order at least 3 days ahead or an eligible refund
~~~

## 5. Phản biện sample-agent.diff · 4.4

|STT|Đoạn mã lỗi trong TicketOrderService|Hậu quả trên dữ liệu mẫu|Cách sửa|
|---|---|---|---|
|1|listOrders · `Math.ceil(totalItems / size)`|Chia nguyên 22/5 ra 4 trước khi ceil, thiếu nút trang 5 để xem #21 và #22.|Dùng `(totalItems + (long) size - 1) / size` sau lọc, được 5.|
|2|cancelOrder · `orderRepository.findById(orderId).get()`|Huỷ #9999 ném NoSuchElementException, thành 500 thay vì 404.|Dùng orElseThrow với ApiException NOT_FOUND, trả JSON error.|
|3|addTickets · `fee -= ticketPrice * ADDED_TICKET_DISCOUNT_PERCENT / 100`|#7 thêm 4 chỉ giảm 75000 một lần, thu 1925000, thừa 75000.|Hai vé đầu nguyên giá, nhân số vé vượt 2 với 85% đơn giá. Kết quả 1850000.|

## 6. Git, phạm vi và build · 4.5

Gradle chạy test và bootRun. XML của OrderRulesTest ghi tests="13" skipped="0" failures="0" errors="0". Kiểm tra hồi quy tạo đơn và giải phóng chỗ sau mục 4.

~~~text
POST orders {"customerName":"Exam QA","eventId":1,"ticketType":"VIP","quantity":7} => 400 {"error":"quantity must be a whole number from 1 to 6"} PASS
POST orders {"customerName":"Exam QA","eventId":1,"ticketType":"VIP","quantity":5} => 409 {"error":"Not enough VIP seats left for this event"} PASS
POST orders {"customerName":"Exam QA","eventId":1,"ticketType":"VIP","quantity":4} => 201 {"ticketAmount":2800000,"status":"PENDING"} PASS
POST orders/2/cancel {} => 200 {"status":"CANCELLED"} PASS
POST orders {"customerName":"Exam QA","eventId":1,"ticketType":"VIP","quantity":2} => 201 {"quantity":2} PASS
~~~

Hai POST orders đồng thời mua mỗi đơn 2 VIP sự kiện 4 khi còn 2 chỗ trả 201 và 409. SQL SUM(quantity) của PENDING và PAID cùng loại bằng 4, đúng sức chứa.

Chrome qua Vite sau các bước trên, trước hai fixture ngày biên. Thử thêm vé, tải lại, mở lịch sử, thanh toán TIX10, huỷ, tạo đơn và xem báo cáo 01–19/12. Trích kết quả từ giao diện.

~~~text
Thêm vé thành công · #5 · 200.000 ₫
Reload [ '19/12/2026 · 3 → 4 vé (+1) 200.000 ₫' ]
Thanh toán thành công · #5 · 720.000 ₫
Huỷ đơn thành công · #4
Tạo đơn vé thành công · #26
Đơn đã thanh toán 12
Đơn dùng mã 7
Tỷ lệ dùng mã 58%
Doanh thu 20.875.000 ₫
mobile width 390
Console errors []
~~~

Sau khi nạp lại seed riêng, Chrome chọn 5 đơn/trang và bấm Sau 4 lần được [ '#21', '#22' ]. Lọc PAID và VIP được [ '#10', '#14', '#15', '#17' ].

Ảnh chụp trạng thái Git tại 5385d86 ngay trước commit hồ sơ. Thay đổi giới hạn trong nghiệp vụ, giao diện, cấu hình kiểm tra JSON, kiểm thử và tài liệu. Giữ nguyên init.sql, sample-agent.diff, không theo dõi .env hay thư mục sinh tự động.

~~~text
$ git log --oneline
5385d86 Connect React order dialogs, ticket filters and date-range sales report
2631975 Implement transactional order operations, sales reporting and contract tests
00def58 Specify EventTix contracts, refund policy and verification plan
12a78c8 Baseline: unmodified Exam 11 starter kit
$ git diff --stat 12a78c8 HEAD
 AGENTS.md                                          |   6 +
 checks/api.mjs                                     |  85 ++++++
 docs/PLAN.md                                       |  11 +
 docs/SPEC.md                                       |  13 +
 .../eventtix/controller/TicketOrderController.java |  47 +++-
 .../eventtix/exception/GlobalExceptionHandler.java |   6 +-
 .../java/com/eventtix/model/TicketAddition.java    |  39 +++
 .../com/eventtix/repository/EventRepository.java   |   7 +-
 .../repository/TicketAdditionRepository.java       |   9 +
 .../eventtix/repository/TicketOrderRepository.java |  12 +-
 .../main/java/com/eventtix/service/OrderRules.java |  18 ++
 .../com/eventtix/service/TicketOrderService.java   | 165 +++++++++--
 .../src/main/resources/application.properties      |   2 +
 .../java/com/eventtix/service/OrderRulesTest.java  |  25 ++
 eventtix-orders/frontend/index.html                |   1 +
 eventtix-orders/frontend/src/App.jsx               | 308 ++++++++++++---------
 eventtix-orders/frontend/src/api/ordersApi.js      |  44 +--
 eventtix-orders/frontend/src/styles.css            | 121 ++++----
 18 files changed, 655 insertions(+), 264 deletions(-)
$ git status
On branch main
nothing to commit, working tree clean
$ npm run build

> eventtix-frontend@1.0.0 build
> vite build

vite v5.4.21 building for production...
transforming...
✓ 32 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.46 kB │ gzip:  0.30 kB
dist/assets/index-LeOhOCrG.css    3.82 kB │ gzip:  1.56 kB
dist/assets/index-fU827Eqc.js   151.90 kB │ gzip: 49.36 kB
✓ built in 404ms
~~~
