# Role and button permissions

Account Management offers ADMIN, RD, PUR, SC, NPD and GTIN for both new and existing users. Role values are stored in lowercase; uppercase and surrounding whitespace are accepted. OTH is only the fallback permission column for unrecognized or empty legacy roles, and is not an account option.

## Installation

Run both migrations on the application's configured database:

```sh
php artisan migrate --path=database/migrations/2026_11_29_000001_create_role_button_permissions.php
php artisan migrate --path=database/migrations/2026_11_29_000002_rename_b038_button.php
```

The migration creates `proj1_2_role_privs_button_npd` (B001–B039) and `proj1_2_role_privs_button_bs` (BS001–BS022). Each has `button_code`, `button_name`, and the seven role columns `admin`, `npd`, `rd`, `pur`, `sc`, `gtin`, `oth`. All seeded permissions are Y, matching the supplied reference. Existing tables must have those columns. Re-running preserves existing restrictions and inserts only missing button codes. Rollback retains permission tables because they may already contain business configuration.

## Changing a permission

Update the relevant role column by button code, for example:

```sql
UPDATE proj1_2_role_privs_button_bs
SET npd = 'N'
WHERE button_code = 'BS001';
```

This disables Generate Business ID for NPD and returns HTTP 403 for direct requests to that action. Set it back to Y to restore access. Changes are read on the next request; an already open page needs a refresh to update button appearance. Existing completion, ownership and other disabled conditions still apply. ADMIN also follows this matrix; Account Management and Export-to-SAP retain their existing admin controls.

The full reference catalog is in `config/button_permissions.php`. Buttons use stable codes rather than labels. B027 retains `button_Semi_FG_LV1_Comp_New_Del` for Delete in the parent component list. B038 uses `button_Semi_FG_LV1_Comp_New_Del2` for the footer Delete in component Detail (the supplied follow-up image). They have independent permissions and separate server routes, and each delete confirmation retains its originating code. The second migration renames B038 without changing any role values or B027. Back/Cancel/Reset codes control their buttons without blocking unrelated navigation to the destination page.

Before the permission tables exist, authenticated users retain existing button access to support deployment ordering. Once a table exists, missing rows or values other than Y deny the action. No long-lived permission cache is used.

## Requirement review (2026-11-29)

Confirmed against the supplied images and the user's reply:

- Account options: ADMIN, RD, PUR, SC, NPD, GTIN; OTH is a fallback only.
- Reference catalogs: exactly B001–B039 and BS001–BS022, with the supplied button names.
- Seven role columns, initially Y for every button (427 permission values).
- N disables the corresponding button; protected requests return 403. Existing business rules can still disable a Y button.
- Permission changes are currently made in the database, with no new permission editor screen.

Review corrections: the FG component delete form now explicitly uses B015. Business Supply material lookups accept any of BS015 (View), BS016 (Delete), or BS017 (Next), so denying Next does not break permitted View/Delete workflows. These lookups are read-only; mutation endpoints retain their own permission checks.

Confirmed in the follow-up: buttons without dedicated codes may share permissions. The mappings reuse B014 for FG New Component View/Edit, BS009 for BS New Component Add/View, and B035 for nested New Component View/Edit. B027 keeps its original name; B038 adds the suffix `2`, with separate per-button checks as described above.

The review and automated tests do not establish that the change has been installed or verified against the real Oracle database. The migration and role-by-role acceptance checks remain deployment work.
