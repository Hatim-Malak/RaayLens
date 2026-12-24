from __future__ import annotations

import argparse
import json
from pathlib import Path

from collectors.csv_importer import confirm_csv_import, preview_csv_bytes
from db import create_product_with_listing, ensure_indexes, get_database, serialize_doc


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Preview and import a reviews CSV into the shared RaayLens MongoDB database."
    )
    parser.add_argument("csv_path", type=Path, help="Path to the CSV file to import.")
    parser.add_argument("--listing-id", help="Existing listing ObjectId string.")
    parser.add_argument(
        "--create-demo-product",
        action="store_true",
        help="Create a test product and listing if --listing-id is not provided.",
    )
    parser.add_argument("--product-name", default="RaayLens Demo Earbuds")
    parser.add_argument("--product-model", default="RL-100")
    parser.add_argument("--product-variant", default="Matte Black")
    parser.add_argument("--store", default="csv")
    parser.add_argument("--test-data", action="store_true", help="Mark imported rows as test data.")
    parser.add_argument("--preview-only", action="store_true", help="Preview rows without saving.")
    parser.add_argument("--mongo-uri", default=None, help="Override MONGO_URI.")
    args = parser.parse_args()

    content = args.csv_path.read_bytes()
    preview = preview_csv_bytes(content, is_test_data=args.test_data)

    if args.preview_only:
        print(json.dumps(preview.to_dict(), ensure_ascii=False, indent=2))
        return 0 if not preview.header_errors else 1

    db = get_database(args.mongo_uri)
    ensure_indexes(db)

    listing_id = args.listing_id
    if not listing_id:
        if not args.create_demo_product:
            raise SystemExit("Provide --listing-id or pass --create-demo-product.")
        _, listing_oid = create_product_with_listing(
            db,
            name=args.product_name,
            model=args.product_model,
            variant=args.product_variant,
            store=args.store,
            access_status="test_data" if args.test_data else "pending",
        )
        listing_id = str(listing_oid)

    preview_res, summary = confirm_csv_import(
        db,
        listing_id,
        content,
        is_test_data=args.test_data,
    )
    output = {
        "preview": preview_res.to_dict(),
        "summary": serialize_doc(summary.to_dict()) if summary else None,
    }
    print(json.dumps(output, ensure_ascii=False, indent=2))
    return 0 if not preview_res.header_errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
