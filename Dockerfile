FROM nginx/nginx-unprivileged:stable-alpine

USER root
RUN apk add --no-cache apache2-utils
USER nginx

COPY nginx.conf /etc/nginx/nginx.conf
COPY docs/ /srv/lectorxml/
COPY --chmod=0555 docker-entrypoint.sh /usr/local/bin/lector-xml

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]

ENTRYPOINT ["/usr/local/bin/lector-xml"]
