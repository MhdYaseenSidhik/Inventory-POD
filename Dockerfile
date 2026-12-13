# Serves the published static data (and the dashboard build from T4) behind nginx.
FROM nginx:1.27-alpine
COPY public/ /usr/share/nginx/html/
EXPOSE 80
