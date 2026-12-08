# My Miracle Pay — production image (Next.js standalone server + migration runner).
#   docker build -t mymiraclepay .
#   docker run -p 3000:3000 --env-file .env mymiraclepay
#   docker run --env-file .env mymiraclepay node migrator/migrate.mjs
FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.33.1 --activate
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

# drizzle-kit is a dev dependency, so migrations run through a tiny script that only
# needs drizzle-orm + pg, installed on their own at the versions the app uses.
FROM base AS migrator
WORKDIR /migrator
COPY package.json /tmp/package.json
RUN node -e "const p=require('/tmp/package.json').dependencies;require('fs').writeFileSync('package.json',JSON.stringify({type:'module',dependencies:{'drizzle-orm':p['drizzle-orm'],pg:p.pg}}))" \
 && npm install --omit=dev --no-audit --no-fund

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
COPY --from=migrator --chown=app:app /migrator ./migrator
COPY --chown=app:app drizzle ./drizzle
COPY --chown=app:app scripts/migrate.mjs ./migrator/migrate.mjs
USER app
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server.js"]
