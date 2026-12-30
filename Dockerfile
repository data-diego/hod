# syntax=docker/dockerfile:1
FROM node:24-alpine AS builder
RUN npm install -g pnpm@12
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG VITE_CONVEX_URL
ARG REPO_PATH=~/code/hod
RUN test -n "$VITE_CONVEX_URL" || (echo "Set the VITE_CONVEX_URL build argument. See Deployment in README.md." && exit 1)
RUN pnpm build

FROM nginx:alpine
ARG VITE_CONVEX_URL
ENV CONVEX_SITE_URL=${VITE_CONVEX_URL/.convex.cloud/.convex.site}
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
