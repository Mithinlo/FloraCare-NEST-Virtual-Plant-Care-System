# Heroku / Railway / Render — production process definition
#
# Fixes vs original:
#   - worker-class gevent  (required by Flask-SocketIO; was missing)
#   - WEB_CONCURRENCY      (platform sets this automatically; was hardcoded 4)
#   - worker-connections   (gevent handles concurrent I/O per worker)
#   - preload              (saves memory by sharing app code across workers)
#   - access-logfile -     (log to stdout so platform captures it)
#   - error-logfile  -     (log to stderr so platform captures it)
#   - forwarded-allow-ips  (trust X-Forwarded-For from the platform's proxy)

web: gunicorn app:app \
       --bind "0.0.0.0:$PORT" \
       --workers "${WEB_CONCURRENCY:-2}" \
       --worker-class gevent \
       --worker-connections 1000 \
       --timeout 120 \
       --keep-alive 5 \
       --preload \
       --access-logfile - \
       --error-logfile - \
       --log-level info \
       --forwarded-allow-ips "*"
