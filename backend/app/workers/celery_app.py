from celery import Celery
from celery.schedules import crontab
from app.core.config import settings

redis_url = settings.REDIS_URL or "redis://redis:6379/0"
# For TLS Redis (rediss://, e.g. Upstash) verify the server certificate by
# default. Operators can override per-environment by setting ssl_cert_reqs in
# REDIS_URL explicitly (e.g. ssl_cert_reqs=none for a trusted/internal endpoint).
if redis_url.startswith("rediss://") and "ssl_cert_reqs=" not in redis_url:
    sep = "&" if "?" in redis_url else "?"
    redis_url += f"{sep}ssl_cert_reqs=required"

# Initialize Celery app
celery_app = Celery(
    "rental_platform_worker",
    broker=redis_url,
    backend=None, # Disable result backend to save Redis requests
)

# Optional configuration
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    # Survive brief Upstash blips. Exit non-zero on sustained broker outage.
    # Crashed worker flips Render state, fires notifyOnFail. ~3 min vs ~50.
    broker_connection_retry_on_startup=True,
    broker_connection_max_retries=10,
    
    # Upstash/Serverless Redis Optimization: Reduce chatter and limits
    worker_send_task_events=False,
    task_send_sent_event=False,
    worker_prefetch_multiplier=1,
    worker_enable_remote_control=False,
    broker_pool_limit=1,
    broker_transport_options={
        "visibility_timeout": 3600,
        "max_connections": 5,
        # An idle worker blocks on BRPOP for polling_interval seconds per command
        # (kombu's default is 1 s: ~86k Upstash commands a day). A job still
        # arrives at once; only the idle wait is longer.
        "polling_interval": 30,
        # Must outlast the BRPOP wait, or every idle poll times out.
        "socket_timeout": 40,
        "socket_connect_timeout": 5,
    },
)

# Discover tasks automatically (you can add tasks later)
celery_app.autodiscover_tasks(["app.workers"])

# Periodic work. Dispatched via embedded beat flag (-B) on roomivo-worker
# or a dedicated beat instance. Must run as single scheduler instance to avoid
# duplicate dispatches.
#
# Raw identity documents on the storage fallback path have no TTL of their own,
# so this sweep is the only thing that reclaims them. Every 15 minutes against a
# 1 hour retention bounds a stray ID image's life to ~1h15m.
celery_app.conf.beat_schedule = {
    "purge-stale-identity-docs": {
        "task": "app.workers.tasks.purge_stale_identity_docs_task",
        "schedule": crontab(minute="*/15"),
    },
    # Rejected and withdrawn applications are deleted 30 days after their last change.
    "purge-stale-applications": {
        "task": "app.workers.tasks.purge_stale_applications_task",
        "schedule": crontab(hour=3, minute=0),
    },
    # Every night: listings of agencies whose professional card has expired.
    "close-expired-agencies": {
        "task": "app.workers.tasks.close_expired_agencies_task",
        "schedule": crontab(hour=0, minute=10),
    },
    # Bank details for a first payment: 60 days after the lease starts, at the latest.
    "erase-old-bank-details": {
        "task": "app.workers.tasks.erase_old_bank_details_task",
        "schedule": crontab(hour=2, minute=30),
    },
    # Every morning, 8:00 or 9:00 in Paris; weekly ones go out on Mondays.
    "send-notification-summaries": {
        "task": "app.workers.tasks.send_notification_summaries_task",
        "schedule": crontab(hour=7, minute=0),
    },
}
