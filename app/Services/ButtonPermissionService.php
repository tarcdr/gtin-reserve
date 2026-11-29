<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ButtonPermissionService
{
    /** @return array<string, bool> */
    public function forUser(?User $user): array
    {
        $role = strtolower(trim((string) $user?->role));
        if (! in_array($role, config('button_permissions.roles'), true)) {
            $role = 'oth';
        }

        $permissions = [];
        foreach (config('button_permissions.tables') as $table => $buttons) {
            // Keep the app usable during deployment before the migration runs.
            $rows = Schema::hasTable($table)
                ? DB::table($table)->get()->mapWithKeys(function ($row) {
                    $row = array_change_key_case((array) $row, CASE_LOWER);

                    return [strtoupper(trim($row['button_code'])) => $row];
                })->all()
                : null;

            foreach ($buttons as $code => $name) {
                $permissions[$code] = $user !== null && ($rows === null
                    || strtoupper(trim((string) ($rows[$code][$role] ?? 'N'))) === 'Y');
            }
        }

        return $permissions;
    }
}
