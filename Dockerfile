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
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
