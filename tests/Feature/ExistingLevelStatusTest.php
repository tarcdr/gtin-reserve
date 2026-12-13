<?php

namespace Tests\Feature;

use App\Services\BomContextService;
use App\Services\ExistingComponentService;
use App\Services\ExistingLevelService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ExistingLevelStatusTest extends TestCase
{
    private ExistingLevelService $service;
    private array $input = ['fgMaterialId' => 'FG1', 'fgBomId' => 'BFG', 'semiFgLv2BomId' => 'BL2', 'componentId' => 'EXISTING', 'no' => '1'];

    protected function setUp(): void
    {
        parent::setUp();
        (require database_path('migrations/2026_11_29_000001_create_role_button_permissions.php'))->up();
        config(['database.connections.oracle' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '']]);
        DB::purge('oracle');
        foreach ([
            'PROJ1_2_DML_FG_MATTYPE_1' => ['MATERIAL_ID_FG_1', 'FG_BOM_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_SEMI_L2_BOM' => ['FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_SEMI_L2_ID' => ['FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'SEMI_FG_LV2_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_SEMI_L1_BOM' => ['FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'SEMI_FG_LV1_BOM_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_SEMI_L1_ID' => ['FG_BOM_ID', 'SEMI_FG_LV1_BOM_ID', 'SEMI_FG_LV1_ID', 'STATUS_ROW'],
        ] as $table => $columns) {
            DB::connection('oracle')->getSchemaBuilder()->create($table, function (Blueprint $schema) use ($columns) {
                foreach ($columns as $column) $schema->string($column)->nullable();
            });
        }
        DB::connection('oracle')->table('PROJ1_2_DML_FG_MATTYPE_1')->insert(['MATERIAL_ID_FG_1' => 'FG1', 'FG_BOM_ID' => 'BFG', 'STATUS_ROW' => 'INS']);
        $this->service = new class(new ExistingComponentService, new BomContextService) extends ExistingLevelService {
            public function availability(int $level): array { return ['ready' => true]; }
        };
    }

    private function seedLevel(int $level, string $status, bool $onId = false, string $fg = 'BFG', string $l2 = 'BL2'): void
    {
        $bom = $level === 1 ? 'BL1-'.$l2 : $l2;
        DB::connection('oracle')->table("PROJ1_2_DML_SEMI_L{$level}_BOM")->insert([
            'FG_BOM_ID' => $fg, "SEMI_FG_LV{$level}_BOM_ID" => $bom,
            ...($level === 1 ? ['SEMI_FG_LV2_BOM_ID' => $l2] : []), 'STATUS_ROW' => $onId ? 'INS' : $status,
        ]);
        DB::connection('oracle')->table("PROJ1_2_DML_SEMI_L{$level}_ID")->insert([
            'FG_BOM_ID' => $fg, "SEMI_FG_LV{$level}_BOM_ID" => $bom, "SEMI_FG_LV{$level}_ID" => 'L'.$level, 'STATUS_ROW' => $onId ? $status : 'INS',
        ]);
    }

    public function test_existing_lv1_can_be_deleted_by_a_different_creator(): void
    {
        $db = DB::connection('oracle');
        foreach (['PROJ1_2_DML_SEMI_L1_COMP_ID', 'PROJ1_2_DML_SEMI_L1_ID_EXIST', 'PROJ1_2_DML_SEMI_L1_BOM_EXIST'] as $table) {
            $db->getSchemaBuilder()->create($table, function (Blueprint $schema) {
                foreach (['FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'SEMI_FG_LV1_BOM_ID', 'SEMI_FG_LV1_BOM_ID_EXIST'] as $column) $schema->string($column)->nullable();
            });
        }
        $db->getSchemaBuilder()->create('PROJ1_2_TRN_LOG', function (Blueprint $schema) {
            foreach (['TABLE_NAME_TRN', 'TYPE_DML_TRN', 'USER_DML_TRN', 'USER_ROLE_DML_TRN', 'TIME_DML_TRN'] as $column) $schema->string($column)->nullable();
        });
        $row = ['FG_BOM_ID' => 'BFG', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV1_BOM_ID_EXIST' => 'EXISTING'];
        foreach (['ID', 'BOM'] as $kind) $db->table("PROJ1_2_DML_SEMI_L1_{$kind}_EXIST")->insert($row);
        $parents = \Mockery::mock(BomContextService::class);
        $parents->shouldReceive('level')->once()->andReturn([
            'no' => '1', 'bomId' => 'EXISTING', 'semiFgLv2BomId' => 'BL2',
            'userCreate' => 'another-user', 'statusRow' => 'INS', 'idStatus' => 'INS',
        ]);
        $components = \Mockery::mock(ExistingComponentService::class)->makePartial();
        $components->shouldReceive('callDeleteProcedure')->once()->with('PROJ1_2_DEL_BOM_SEMI_L1_EXIST', [
            'P_FG_BOM_ID' => 'BFG', 'P_SEMI_FG_LV2_BOM_ID' => 'BL2', 'P_SEMI_FG_LV1_BOM_ID_EXIST' => 'EXISTING',
            'P_USER_ROLE' => 'RD', 'P_USER' => 'tester',
        ]);
        $service = new class($components, $parents) extends ExistingLevelService {
            public function context(int $level, array $input, bool $lock = false): array
            {
                return $input + ['canWrite' => true];
            }
        };
        $service->delete(1, $this->input, 'tester', 'RD');
        // Only the procedure owns the mutation and audit log; the app must not duplicate them.
        foreach (['ID', 'BOM'] as $kind) $this->assertSame(1, $db->table("PROJ1_2_DML_SEMI_L1_{$kind}_EXIST")->count());
        $this->assertSame(0, $db->table('PROJ1_2_TRN_LOG')->count());
    }

    public static function closedCases(): array
    {
        $cases = [];
        foreach ([1, 2] as $lv) foreach (['COM', 'ETS'] as $status) foreach ([false, true] as $id) $cases[] = [$lv, $status, $id];
        return $cases;
    }

    #[DataProvider('closedCases')]
    public function test_closed_new_level_blocks_existing_save_and_delete(int $level, string $status, bool $onId): void
    {
        if ($level === 1) $this->seedLevel(2, 'INS');
        $this->seedLevel($level, $status, $onId);
        $this->assertFalse($this->service->context($level, $this->input)['canWrite']);
        foreach (['save', 'delete'] as $operation) {
            try {
                $this->service->$operation($level, $this->input, 'tester', 'admin');
                $this->fail('Closed level permitted '.$operation);
            } catch (ValidationException $e) { $this->assertArrayHasKey('componentId', $e->errors()); }
        }
        $this->assertSame(0, DB::connection('oracle')->transactionLevel());
    }

    public function test_no_new_lv2_and_ins_new_lv2_allow_existing_operations(): void
    {
        $this->assertTrue($this->service->context(2, $this->input)['canWrite']);
        $this->seedLevel(2, 'INS');
        $this->assertTrue($this->service->context(2, $this->input)['canWrite']);
    }

    public function test_closed_parent_lv2_blocks_existing_lv1(): void
    {
        $this->seedLevel(2, 'COM');
        $this->assertFalse($this->service->context(1, $this->input)['canWrite']);
    }

    public function test_closed_new_level_is_scoped_to_fg_and_parent_lv2(): void
    {
        $this->seedLevel(2, 'COM', false, 'OTHER-FG');
        $this->assertTrue($this->service->context(2, $this->input)['canWrite']);
        $this->seedLevel(2, 'INS');
        $this->seedLevel(1, 'COM', false, 'BFG', 'OTHER-L2');
        $this->assertTrue($this->service->context(1, $this->input)['canWrite']);
    }

    public static function newLv2DeleteCases(): array
    {
        return [['fg', 'COM', false], ['fg', 'ETS', false], ['bom', 'COM', false], ['id', 'COM', false], ['fg', 'INS', true]];
    }

    #[DataProvider('newLv2DeleteCases')]
    public function test_new_lv2_delete_checks_saved_fg_and_lv2_status_before_procedure(string $target, string $status, bool $allowed): void
    {
        $this->seedLevel(2, 'INS');
        $table = match ($target) {
            'fg' => 'PROJ1_2_DML_FG_MATTYPE_1', 'bom' => 'PROJ1_2_DML_SEMI_L2_BOM', default => 'PROJ1_2_DML_SEMI_L2_ID',
        };
        DB::connection('oracle')->table($table)->update(['STATUS_ROW' => $status]);
        $controller = new class extends \App\Http\Controllers\SemiFgLv2BomController {
            public int $calls = 0;
            public function __construct() {}
            protected function callDeleteProcedure(string $program, array $bindings, array $context = []): array
            {
                $this->calls++;
                return ['countRow' => 1];
            }
        };
        $this->app->instance(\App\Http\Controllers\SemiFgLv2BomController::class, $controller);
        $this->actingAs(new \App\Models\User(['user_login' => 'tester', 'role' => 'RD', 'is_active' => true]));
        $response = $this->from('/product/view?materialId=FG1')->delete(route('packmaterial.semi-fg-lv2-bom.delete'), [
            ...$this->input, 'semiFgLvBomId' => 'BL2', 'deleteScope' => 'level', 'backRoute' => 'product.view',
            // Submitted status must not override the saved state.
            'statusRow' => 'INS', 'fgStatus' => 'INS',
        ]);
        if ($allowed) $response->assertSessionHasNoErrors();
        else $response->assertSessionHasErrors('componentId');
        $this->assertSame($allowed ? 1 : 0, $controller->calls);
        $this->assertSame(1, DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L2_BOM')->count());
        $this->assertSame(0, DB::connection('oracle')->transactionLevel());
    }

    public static function outerLevels(): array { return [[1], [2]]; }

    #[DataProvider('outerLevels')]
    public function test_outer_level_delete_reports_zero_rows_instead_of_success(int $level): void
    {
        $this->seedLevel(2, 'INS');
        if ($level === 1) $this->seedLevel(1, 'INS');
        $class = $level === 1 ? \App\Http\Controllers\SemiFgLv1BomController::class : \App\Http\Controllers\SemiFgLv2BomController::class;
        $controller = $level === 1
            ? new class extends \App\Http\Controllers\SemiFgLv1BomController {
                public function __construct() {}
                protected function callDeleteProcedure(string $program, array $bindings, array $context = []): array { return ['program' => $program, 'countRow' => 0, 'rawError' => '', 'bindings' => $bindings]; }
              }
            : new class extends \App\Http\Controllers\SemiFgLv2BomController {
                public function __construct() {}
                protected function callDeleteProcedure(string $program, array $bindings, array $context = []): array { return ['program' => $program, 'countRow' => 0, 'rawError' => '', 'bindings' => $bindings]; }
              };
        $this->app->instance($class, $controller);
        $this->actingAs(new \App\Models\User(['user_login' => 'tester', 'role' => 'admin', 'is_active' => true]));
        $form = '/product/view?materialId=FG1';
        $response = $this->from($form)->delete(route('packmaterial.semi-fg-lv'.$level.'-bom.delete'), [
            ...$this->input, 'semiFgLvBomId' => $level === 1 ? 'BL1-BL2' : 'BL2',
            'deleteScope' => 'level', 'backRoute' => 'product.view', 'referentMaterialId' => 'FG1',
        ]);
        $response->assertRedirect($form)->assertSessionHasErrors('delete')->assertSessionHas('deleteDebug.countRow', 0)
            ->assertSessionHas('deleteDebug.program', 'PROJ1_2_DEL_BOM_SEMI_L'.$level);
    }

    public function test_lv2_outer_delete_is_blocked_while_lv1_exists_before_calling_procedure(): void
    {
        $this->seedLevel(2, 'INS'); $this->seedLevel(1, 'INS');
        $controller = new class extends \App\Http\Controllers\SemiFgLv2BomController {
            public int $calls = 0;
            public function __construct() {}
            protected function callDeleteProcedure(string $program, array $bindings, array $context = []): array { $this->calls++; return ['countRow' => 1]; }
        };
        $this->app->instance(\App\Http\Controllers\SemiFgLv2BomController::class, $controller);
        $this->actingAs(new \App\Models\User(['user_login' => 'tester', 'role' => 'admin', 'is_active' => true]));
        $this->delete(route('packmaterial.semi-fg-lv2-bom.delete'), [...$this->input, 'semiFgLvBomId' => 'BL2', 'deleteScope' => 'level'])->assertSessionHasErrors('delete');
        $this->assertSame(0, $controller->calls);
    }

}
