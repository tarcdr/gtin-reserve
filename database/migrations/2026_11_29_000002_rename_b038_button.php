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
        if (Schema::hasTable('proj1_2_role_privs_button_npd')) {
            DB::table('proj1_2_role_privs_button_npd')
                ->where('button_code', 'B038')
                ->update(['button_name' => $name]);
        }
    }
};
