"""
The worker's idle polling of Redis is billed per command (Upstash pay-as-you-go).
kombu waits on BRPOP for `polling_interval` seconds per command; at the default
of 1 second an idle worker sent ~86,000 commands a day (2026-10-21).
"""

import pytest
from kombu.exceptions import OperationalError

from app.workers.celery_app import celery_app


def test_idle_worker_polls_redis_at_most_twice_a_minute():
    options = celery_app.conf.broker_transport_options
    assert options["polling_interval"] >= 30


def test_socket_timeout_outlasts_the_blocking_wait():
    # A read timeout shorter than the BRPOP wait would fail every idle poll.
    options = celery_app.conf.broker_transport_options
    assert options["socket_timeout"] > options["polling_interval"]


def test_connecting_still_fails_fast():
    assert celery_app.conf.broker_transport_options["socket_connect_timeout"] <= 5


def test_the_installed_queue_and_redis_versions_work_together():
    """Two versions that don't fit fail with VersionMismatch before trying to connect: the
    worker then stops at every start while the site itself runs on."""
    with celery_app.connection_for_write("redis://127.0.0.1:1/0") as connection:
        with pytest.raises(OperationalError):  # nobody listens there: it did try
            celery_app.send_task("any", connection=connection, retry=False)
