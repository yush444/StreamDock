# Build context is a prepared directory containing web-backend/ and these files.
# Reuse the existing self-hosted runtime's Node, nginx and native SQLite addon.
ARG BASE_IMAGE=streamdock:local
FROM ${BASE_IMAGE}
COPY web-backend/ /opt/iptvnator/web-backend/
COPY nginx.conf /etc/nginx/http.d/tv.conf.template
COPY start.sh /usr/local/bin/iptvnator-tv-entrypoint
RUN chmod +x /usr/local/bin/iptvnator-tv-entrypoint
ENV IPTVNATOR_STORAGE=none
CMD ["iptvnator-tv-entrypoint"]
