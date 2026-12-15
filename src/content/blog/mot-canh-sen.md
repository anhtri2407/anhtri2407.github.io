---
title: Cánh sen đi qua những khúc sông
description: Làm sao để một cánh hoa trôi qua nhiều bức tranh mà không nhảy cóc khi trang đổi chiều rộng?
pubDate: 2026-12-15
tags: [SVG, Canvas]
---

Chạm vào đóa sen ở [đầu trang](/#top-pond), bạn sẽ thấy một cánh hoa rời đài. Khi cuộn xuống, thử tìm lại cánh hoa ấy ở khúc sông sau. Nó phải qua được cả những đoạn sông chưa hiện lên màn hình.

## Một dòng sông, nhiều mảnh giấy

Mỗi đoạn sông nằm trong một bức tranh riêng. Một bài viết mới có thể làm bờ bên này dài thêm. Trên điện thoại, phần chữ lại nằm phía trên tranh thay vì bên cạnh. Nếu vẽ cả con sông trên một tấm ảnh dài, chỉ cần đổi cỡ chữ là cảnh vật hai bên bờ đã có thể lệch nhau.

Vì vậy, mỗi đoạn có một đường cong riêng, nhưng đều gặp đoạn kế tiếp ở giữa trang. Hai bờ vẽ bằng SVG. Đàn cá, những gợn nhỏ và cánh hoa được vẽ trên một lớp Canvas trong suốt.

## Đo theo dòng chảy

Một đoạn sông uốn khúc dài hơn khoảng cách từ đầu đến cuối bức tranh. Nếu chỉ lấy độ cao trên màn hình làm mốc, cánh sen sẽ lao ngang mỗi khi gặp một khúc cua.

Thay vào đó, chương trình đặt những mốc nhỏ cách nhau khoảng ba điểm ảnh dọc theo lòng sông. Mốc cuối của đoạn trước là điểm bắt đầu của đoạn sau. Mỗi lần vẽ, chỉ cần biết cánh hoa đã đi được bao xa để tìm đúng chỗ đặt nó.

Đến [đồng lúa](/#ghi-chu), cánh sen dạt vào bờ. Dòng nước vẫn đi tiếp.
