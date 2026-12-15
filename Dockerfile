# syntax=docker/dockerfile:1
# Website Metro (TanStack Start SSR) → server Node độc lập ở .output/server/index.mjs, cổng 3000.
#
#   docker build --build-arg VITE_API_BASE_URL=https://api.example.com -t metroticket-web .
#   docker run -p 3000:3000 metroticket-web
#
# VITE_API_BASE_URL được gắn cứng vào bundle lúc build (không đổi được lúc chạy): đổi domain API thì build lại.

# Build chạy trên kiến trúc của máy build (nhanh, không qua QEMU); output là JS thuần nên chạy được mọi kiến trúc.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@11.1.3 >/dev/null
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG VITE_API_BASE_URL
RUN test -n "$VITE_API_BASE_URL" || { echo "Thiếu --build-arg VITE_API_BASE_URL" >&2; exit 1; }
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN pnpm build

FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT}/" || exit 1
CMD ["node", ".output/server/index.mjs"]
