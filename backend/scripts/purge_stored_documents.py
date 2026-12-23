#!/usr/bin/env python3
"""
Purge the source documents left by the retired /documents vault.

/documents/upload stored IDs, payslips and tax notices under documents/{user_id}/
and then crashed before writing its row, so most of those files belong to no
row and no user can see or delete them. Roomivo must not hold them (CLAUDE.md:
no identity or financial source documents at rest).

Usage (from backend/, with the production environment loaded):
  python scripts/purge_stored_documents.py            # dry run: counts only
  python scripts/purge_stored_documents.py --execute  # delete objects, then rows
"""
import argparse
import asyncio
import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import delete, func, select  # noqa: E402

from app.core.database import AsyncSessionLocal  # noqa: E402
from app.models.document import Document  # noqa: E402
from app.services.storage import storage  # noqa: E402

PREFIX = "documents/"


def _count_objects() -> int:
    if storage.client and not storage.is_local:
        pages = storage.client.get_paginator("list_objects_v2").paginate(
            Bucket=storage.bucket_name, Prefix=PREFIX
        )
        return sum(len(page.get("Contents", [])) for page in pages)
    root = os.path.join(storage.local_path, PREFIX)
    return sum(len(files) for _, _, files in os.walk(root))


async def main(execute: bool) -> None:
    async with AsyncSessionLocal() as session:
        rows = (await session.execute(select(func.count()).select_from(Document))).scalar_one()
    objects = _count_objects()
    print(f"documents rows: {rows}; stored objects under {PREFIX}: {objects}")
    if not execute:
        print("Dry run: nothing deleted. Re-run with --execute to delete them.")
        return

    deleted = await storage.delete_files_by_prefix(PREFIX)
    async with AsyncSessionLocal() as session:
        await session.execute(delete(Document))
        await session.commit()
    print(f"Deleted {deleted} of {objects} objects and {rows} rows.")
    if deleted < objects:
        print("Some objects were not deleted (see the log); run it again.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--execute", action="store_true", help="delete (default is a dry run)")
    asyncio.run(main(parser.parse_args().execute))
