# Role and button permissions

Account Management reads its role list from `proj1_2_role.ROLE_NAME` for both new and existing users. The same database list validates submitted roles; no hardcoded list is used. Values are trimmed, deduplicated and compared without case sensitivity, with lowercase storage. The app keeps the returned master-row order rather than sorting the names alphabetically. OTH remains the permission fallback for roles without a dedicated matrix column, and appears in the account list only if present in `proj1_2_role`.

## Installation

Run the migrations on the application's configured database:

```sh
php artisan migrate --path=database/migrations/2026_11_29_000001_create_role_button_permissions.php
php artisan migrate --path=database/migrations/2026_11_29_000002_rename_b038_button.php
php artisan migrate --path=database/migrations/2026_11_29_000003_add_can_role_permission_columns.php
```

The migration creates `proj1_2_role_privis_button_npd` (B001–B039) and `proj1_2_role_privis_button_bs` (BS001–BS022). Each has `button_code`, `button_name`, and the seven role columns `CAN_ADMIN`, `CAN_NPD`, `CAN_RD`, `CAN_PUR`, `CAN_SC`, `CAN_GTIN`, `CAN_OTH`. Only the confirmed `PRIVIS` table names are used. The application never falls back to tables named `PRIVS`. All seeded permissions are Y, matching the supplied reference. Existing tables must have those columns. Re-running preserves existing restrictions and inserts only missing button codes. Rollback retains permission tables because they may already contain business configuration.

## Changing a permission

Update the relevant role column by button code, for example:

```sql
UPDATE proj1_2_role_privis_button_bs
SET CAN_NPD = 'N'
WHERE button_code = 'BS001';
```

This disables Generate Business ID for NPD and returns HTTP 403 for direct requests to that action. Set it back to Y to restore access. Changes are read on every protected request. Open pages refresh button permissions through the existing access check every 15 seconds and on window focus; refreshing the page also reads current values. Existing completion, ownership and other disabled conditions still apply. ADMIN also follows this matrix; Account Management and Export-to-SAP retain their existing admin controls.

The full reference catalog is in `config/button_permissions.php`. Buttons use stable codes rather than labels. B027 retains `button_Semi_FG_LV1_Comp_New_Del` for Delete in the parent component list. B038 uses `button_Semi_FG_LV1_Comp_New_Del2` for the footer Delete in component Detail (the supplied follow-up image). They have independent permissions and separate server routes, and each delete confirmation retains its originating code. The second migration renames B038 without changing any role values or B027. Back/Cancel/Reset codes control their buttons without blocking unrelated navigation to the destination page.

Permission tables are queried directly, supporting Oracle synonyms and views without relying on schema discovery. Missing/unreadable tables, missing rows, and values other than Y deny the corresponding actions and log a read warning. Missing permission maps also disable guarded client buttons. No long-lived permission cache is used.

## Requirement review (2026-11-29)

Confirmed against the supplied images and the user's reply:

- Updated account-list requirement: available roles come from `proj1_2_role.ROLE_NAME`.
- Reference catalogs: exactly B001–B039 and BS001–BS022, with the supplied button names.
- Seven role columns, initially Y for every button (427 permission values).
- N disables the corresponding button; protected requests return 403. Existing business rules can still disable a Y button.
- Permission changes are currently made in the database, with no new permission editor screen.

Review corrections: the FG component delete form now explicitly uses B015. Business Supply material lookups accept any of BS015 (View), BS016 (Delete), or BS017 (Next), so denying Next does not break permitted View/Delete workflows. These lookups are read-only; mutation endpoints retain their own permission checks.

Confirmed in the follow-up: buttons without dedicated codes may share permissions. The mappings reuse B014 for FG New Component View/Edit, BS009 for BS New Component Add/View, and B035 for nested New Component View/Edit. B027 keeps its original name; B038 adds the suffix `2`, with separate per-button checks as described above.

The review and automated tests do not establish that the change has been installed or verified against the real Oracle database. The migration and role-by-role acceptance checks remain deployment work.

## CAN_* schema correction

The latest screenshot establishes that the matrix columns have the `CAN_` prefix. The application now checks `ADMIN -> CAN_ADMIN`, `NPD -> CAN_NPD`, etc., including `OTH -> CAN_OTH`. It does not use the old bare `ADMIN`/`NPD` column names at runtime. For example, B001 / CAN_ADMIN = N disables Save FG for ADMIN and denies the save endpoint.

The third migration supports installations created by the earlier version: where a bare role column exists and its CAN_* counterpart is missing, it adds the CAN_* column and copies its existing values. It never overwrites an existing CAN_* column. Databases already using CAN_* require no column changes. Commit SQL updates before testing from another connection.
