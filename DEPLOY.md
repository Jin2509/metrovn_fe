# Deploy Website Metro

> Tài liệu đầy đủ (chuẩn bị VPS, DNS, GitHub environment `production`, backend, reverse proxy Caddy, VNPay) nằm ở `docs/DEPLOY.md` trong repo backend. Các "mục 1.x / 3" nhắc tới bên dưới là của tài liệu đó.

**Điều kiện trước:** VPS đã cài Docker, có user `deploy`; backend đã chạy; Caddy đã cấu hình `WEB_DOMAIN` trỏ vào `127.0.0.1:3000`.

**File trong repo:** `Dockerfile`, `.dockerignore`, `deploy/docker-compose.web.yml`, `deploy/deploy-web.sh`, `.github/workflows/ci.yml` (job *Docker image*, *Deploy*), `.github/workflows/deploy.yml`.

## 4. Website (repo `metrovn_fe`)

**Đặc điểm build:** website là TanStack Start (SSR), build ra server Node độc lập (`.output/server/index.mjs`, cổng 3000).

Địa chỉ API `VITE_API_BASE_URL` **được gắn cứng vào bundle lúc build**:
- Đổi domain API thì phải build lại.
- Không đặt bí mật nào vào biến `VITE_*`, vì chúng lộ ra trình duyệt.

### 4.1. GitHub (repo web)
1. Tạo environment `production` với 4 secret SSH như mục 1.4.
   - Thêm variable `WEB_URL` = `https://metro.example.com` để smoke test sau deploy.
   - Tuỳ chọn: `WEB_DEPLOY_PATH` (mặc định `/opt/metroticket-web`).
2. Vào *Settings → Secrets and variables → Actions → Variables* (mức repo) và thêm `VITE_API_BASE_URL` = `https://api.example.com`.
3. Backend phải cho phép origin của web: trong `/opt/metroticket/.env` đặt `APP_CORS_ALLOWED_ORIGINS=https://metro.example.com`, rồi khởi động lại backend:
   ```bash
   cd /opt/metroticket && docker compose -f docker-compose.prod.yml up -d
   ```

### 4.2. Deploy
- **Tự động:** push hoặc merge vào `main`.
  1. *Web CI* chạy typecheck, lint, unit test và e2e.
  2. Job **Docker image** build và quét Trivy, rồi đẩy `ghcr.io/<owner>/metroticket-web` (amd64 và arm64).
  3. Job **Deploy** SSH vào VPS và chạy `deploy/deploy-web.sh`: kéo image, chờ healthy, lỗi thì tự rollback.
- **Chạy tay hoặc rollback:** *Actions → Deploy Web → Run workflow*, nhập tag `sha-<commit>` hoặc `main`.
- **Kiểm tra trên VPS:**
  ```bash
  cd /opt/metroticket-web
  docker compose -f docker-compose.web.yml ps
  docker compose -f docker-compose.web.yml logs -f --tail 100 web
  ```

### 4.3. Chạy thử image ở máy
```bash
docker build --build-arg VITE_API_BASE_URL=http://localhost:8080 -t metroticket-web .
docker run --rm -p 3000:3000 metroticket-web
# hoặc không dùng Docker:
VITE_API_BASE_URL=http://localhost:8080 pnpm build && pnpm start
```

### 4.4. Deploy tay không qua GitHub (khi cần gấp)
```bash
# Trên VPS
docker login ghcr.io -u <github-user>            # mật khẩu = PAT có quyền read:packages
cd /opt/metroticket-web
printf '%s\n' "<PAT>" | bash deploy-web.sh ghcr.io/<owner>/metroticket-web:main <github-user>
```
