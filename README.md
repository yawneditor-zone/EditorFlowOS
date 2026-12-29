# EditorFlow

Hub vận hành cho freelance video editor: CRM đa kênh, kịch bản outreach, content, onboarding, sản xuất, báo giá và hóa đơn. Chạy hoàn toàn trên trình duyệt, không cần backend.

## Chạy

Cần Node 20.19 trở lên.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # kiểm tra kiểu + build vào dist/
npm run preview
```

Deploy Vercel: đưa thư mục này lên GitHub rồi Import trong Vercel (tự nhận Vite). Nếu repo chứa cả thư mục cha, đặt Root Directory là `editorflow`.

Nếu thư mục nằm trong OneDrive, `node_modules` sẽ bị đồng bộ theo. Nên chuyển dự án ra ngoài hoặc loại trừ thư mục đó.

## Phím tắt

- `Ctrl/Cmd + K`: tìm khách, chuyển module, copy kịch bản, tạo task
- `C`: Quick Capture
- `Ctrl/Cmd + Enter`: lưu trong Quick Capture và form ghi lần chạm

## Dữ liệu

- Lưu trong `localStorage` của **đúng trình duyệt và đúng địa chỉ đang mở**. Điện thoại và máy tính không tự đồng bộ: dùng Export/Import JSON để chuyển.
- `localhost` và bản Vercel là hai kho riêng.
- Xóa dữ liệu trình duyệt sẽ mất dữ liệu, nên Export JSON hằng tuần.
- Trước khi dùng thật: Cài đặt → Xóa toàn bộ dữ liệu `[Mẫu]`.

## Cấu trúc

```
src/
  types.ts            Schema, liên kết bằng leadId / projectId / scriptId / seedId
  data/               repository (lưu trữ), store, actions, migrate, seed, kịch bản
  lib/                chấm điểm, follow-up, chống trùng, giá, CSV, webhook, thỏa thuận
  components/         shell, UI, Command Palette, Quick Capture, hồ sơ lead
  pages/              8 phân hệ
```

Đổi sang Supabase/PostgreSQL: viết class mới theo interface `Repository` trong `src/data/repository.ts`. UI chỉ gọi store và actions nên không phải sửa. Interface hiện lưu cả khối dữ liệu; khi nhiều máy cùng ghi, nên chuyển sang lưu theo từng bản ghi.

## Nối n8n

1. Tạo workflow với node **Webhook** (POST). Ở *Allowed Origins (CORS)* để địa chỉ app, ví dụ `http://localhost:5173`.
2. Copy Production URL, dán vào Cài đặt → Webhook n8n, bấm **Test payload**.
3. Gợi ý luồng:

| Sự kiện | Luồng |
|---|---|
| `lead.created` | Webhook → Google Sheets (Append row) |
| `touchpoint.logged` | Webhook → Wait đến `data.nextFollowupDate` → Telegram/Email nhắc |
| `content.ready_to_publish` | Webhook → Buffer/Publer hoặc HTTP Request |
| `invoice.overdue` | Webhook → Telegram + Gmail Draft (xem lại rồi mới gửi) |

Dữ liệu nằm ở `{{$json.body.data}}`. Lưu ý:

- Webhook chỉ bắn khi app đang mở. `invoice.overdue` được kiểm tra khi mở app và mỗi giờ.
- Luồng Wait không tự hủy khi khách đã trả lời. Hãy kiểm tra lại trạng thái trước khi nhắc.
- URL webhook nằm trong trình duyệt và file JSON sao lưu. Ai có URL đều gọi được, nên bật xác thực hoặc dùng đường dẫn khó đoán.
# EditorFlowOS
