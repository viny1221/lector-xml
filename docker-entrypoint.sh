#!/bin/sh
set -eu
umask 077

: "${LECTOR_PASSWORD:?Define LECTOR_PASSWORD antes de iniciar el contenedor}"
printf '%s\n' "$LECTOR_PASSWORD" | htpasswd -n -i -B lector > /tmp/lector-htpasswd
unset LECTOR_PASSWORD

exec nginx -g 'daemon off;'
