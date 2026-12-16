FROM node:22-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app

# نسخ ملفات تعريف الحزم في الـ monorepo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY artifacts/api-server/package.json ./artifacts/api-server/

# تثبيت التبعيات المطلوبة للخادم
RUN pnpm install --frozen-lockfile --filter @workspace/api-server...

# نسخ باقي ملفات المشروع
COPY . .

# بناء الخادم
RUN pnpm --filter @workspace/api-server run build

# إعداد بيئة التشغيل لمنفذ Hugging Face Spaces
ENV NODE_ENV=production
ENV PORT=7860
EXPOSE 7860

# تشغيل الخادم
CMD ["node", "artifacts/api-server/dist/index.mjs"]
