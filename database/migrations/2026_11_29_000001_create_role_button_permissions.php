<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (config('button_permissions.tables') as $name => $buttons) {
            if (! Schema::hasTable($name)) {
                Schema::create($name, function (Blueprint $table) {
                    $table->string('button_code', 5)->primary();
                    $table->string('button_name', 100);
                    foreach (config('button_permissions.roles') as $role) {
                        $table->char('can_'.$role, 1)->default('Y');
                    }
                });
            }

            // Preserve any permissions already configured in an existing table.
            foreach ($buttons as $code => $button) {
                if (! DB::table($name)->where('button_code', $code)->exists()) {
                    DB::table($name)->insert([
                        'button_code' => $code,
                        'button_name' => $button,
                        ...array_fill_keys(array_map(fn ($role) => 'can_'.$role, config('button_permissions.roles')), 'Y'),
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        // Permission tables may predate this migration; retain configured data.
    }
};
