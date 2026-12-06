FROM node:25-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY astro.config.mjs tsconfig.json ./
COPY src/ src/
COPY public/ public/
RUN npm run build

FROM nginx:alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf

FROM web AS release
COPY --from=site-dist / /usr/share/nginx/html/

FROM web AS local
COPY --from=build /app/dist/ /usr/share/nginx/html/
