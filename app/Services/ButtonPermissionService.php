<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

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
            // Query the object directly: Oracle synonyms/views may be readable even
            // when Schema::hasTable() cannot discover them in the current schema.
            $rows = [];
            if ($user !== null) {
                try {
                    $rows = DB::table($table)->get()->mapWithKeys(function ($row) {
                        $row = array_change_key_case((array) $row, CASE_LOWER);

                        return [strtoupper(trim($row['button_code'])) => $row];
                    })->all();
                } catch (QueryException $exception) {
                    Log::warning('button-permissions.read-failed', ['table' => $table, 'code' => $exception->getCode()]);
                }
            }

            foreach ($buttons as $code => $name) {
                $permissions[$code] = $user !== null && strtoupper(trim((string) ($rows[$code]['can_'.$role] ?? 'N'))) === 'Y';
            }
        }

        return $permissions;
    }
}
