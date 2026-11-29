<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $tables = array_keys(config('button_permissions.tables'));
        foreach ($tables as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }
            $columns = array_map('strtolower', Schema::getColumnListing($table));
            foreach (config('button_permissions.roles') as $role) {
                $column = 'can_'.$role;
                // Existing CAN_* values are authoritative and must never be overwritten.
                if (in_array($column, $columns, true) || ! in_array($role, $columns, true)) {
                    continue;
                }
                Schema::table($table, fn (Blueprint $schema) => $schema->char($column, 1)->default('N'));
                DB::table($table)->update([$column => DB::raw(DB::connection()->getQueryGrammar()->wrap($role))]);
            }
        }
    }

    public function down(): void
    {
        // Retain configured permissions and any pre-existing CAN_* columns.
    }
};
