# CARPULSE vehicle catalog import

## Source
Dataset: https://github.com/gor3a/vehicle-makes-models
Release: https://github.com/gor3a/vehicle-makes-models/releases/tag/v1.0.3
Download asset: vehicle-data-csv.zip
License: ODbL-1.0. Preserve attribution to vehicle-makes-models and autoevolution.com. If distributing an adapted database, comply with ODbL share-alike obligations.

## Steps
1. Download `vehicle-data-csv.zip` from the release and extract `engines.csv`.
2. Run migration `202611290002_vehicle_catalog_import_staging.sql`.
3. In Supabase Table Editor, open `vehicle_catalog_import_staging` and use Import data from CSV. Upload `engines.csv`; keep the first row as headers.
4. Review row counts and malformed numeric values before merging.
5. Run the merge SQL in `supabase/import/merge_vehicle_catalog.sql`.
6. Verify counts. Do not truncate existing catalog tables.

The staging table is deliberately text-based so blank or irregular upstream values do not break the CSV import. The merge script converts valid numeric values and skips invalid/blank values.
