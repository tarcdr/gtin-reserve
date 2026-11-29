<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->rename('button_Semi_FG_LV1_Comp_New_Del2');
    }

    public function down(): void
    {
        $this->rename('button_Semi_FG_LV1_Comp_New_Del');
    }

    private function rename(string $name): void
    {
        foreach (['proj1_2_role_privis_button_npd'] as $table) {
            if (Schema::hasTable($table)) {
                DB::table($table)->where('button_code', 'B038')->update(['button_name' => $name]);
            }
        }
    }
};
