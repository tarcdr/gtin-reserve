<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class RoleService
{
    /** Roles available for both account creation and updates. */
    public function names(): array
    {
        return DB::table('proj1_2_role')->select('ROLE_NAME')->get()
            ->map(function ($row) {
                $row = array_change_key_case((array) $row, CASE_LOWER);

                return strtolower(trim((string) ($row['role_name'] ?? '')));
            })
            ->filter(fn ($name) => $name !== '')
            ->unique()->values()->all();
    }
}
