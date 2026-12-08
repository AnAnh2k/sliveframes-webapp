# SliveFrames Admin Frontend (React + Vite)

Trang quản trị web giúp theo dõi danh sách tài khoản, số lượng video mỗi tài khoản đã tạo, hạn mức, trạng thái và lịch sử xuất video từ ứng dụng desktop SliveFrames.

## Cài đặt & Chạy local

```bash
npm install
npm run dev
```

Mặc định chạy tại `http://localhost:5175` và tự động proxy `/api` sang `http://127.0.0.1:4500`.
Khi deploy riêng, cấu hình biến môi trường `VITE_API_BASE_URL` trỏ tới URL Backend API.

## Build production

```bash
npm run build
```

## Khởi tạo Git Repo riêng

```bash
git init
git add .
git commit -m "Initial SliveFrames admin frontend"
git remote add origin <URL_REPO_ADMIN_FE_CUA_BAN>
git push -u origin main
```
