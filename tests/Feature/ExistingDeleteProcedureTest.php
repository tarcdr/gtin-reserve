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

class ExistingDeleteProcedureTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['database.connections.oracle' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '']]);
        DB::purge('oracle');
    }

    public static function componentCases(): array { return [['semi1'], ['semi2']]; }

    #[DataProvider('componentCases')]
    public function test_component_delete_uses_verified_row_and_parent_bindings(string $scope): void
    {
        $level = $scope === 'semi1' ? 1 : 2;
        $table = $level === 1 ? 'PROJ1_2_DML_SEMI_L1_COMP_ID' : 'PROJ1_2_DML_SEMI_L2_COMP_MATID';
        $id = $level === 1 ? 'MATERIAL_ID_M4_EXIST' : 'MATERIAL_ID_M5_EXISTING';
        $db = DB::connection('oracle');
        $db->getSchemaBuilder()->create($table, function (Blueprint $schema) use ($id) {
            foreach (['NO', $id, 'FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'SEMI_FG_LV1_BOM_ID', 'USER_CREATE', 'STATUS_ROW'] as $column) $schema->string($column)->nullable();
        });
        $row = ['NO' => '1', $id => 'COMP', 'FG_BOM_ID' => 'FG', 'SEMI_FG_LV2_BOM_ID' => 'L2', 'SEMI_FG_LV1_BOM_ID' => 'L1', 'USER_CREATE' => 'tester', 'STATUS_ROW' => 'INS'];
        $db->table($table)->insert([$row, array_replace($row, ['FG_BOM_ID' => 'OTHER'])]);
        $service = new class extends ExistingComponentService {
            public array $calls = [];
            public function requireReady(string $scope): void {}
            public function context(string $scope, array $input, bool $lock = false): array
            {
                return ['fgBomId' => 'FG', 'semiFgLv2BomId' => 'L2', 'semiFgLv1BomId' => 'L1', 'canWrite' => true];
            }
            protected function executeDeleteProcedure(string $procedure, array $bindings): array
            {
                $this->calls[] = [$procedure, $bindings];
                return ['countRow' => 1, 'error' => ''];
            }
        };
        $service->delete($scope, ['componentId' => 'COMP', 'no' => '1'], 'tester', 'RD');
        $bindings = [$level === 1 ? 'P_MAT_ID_M4_EXIST' : 'P_MATERIAL_ID_M5_EXIST' => 'COMP', 'P_FG_BOM_ID' => 'FG', 'P_SEMI_FG_LV2_BOM_ID' => 'L2'];
        if ($level === 1) $bindings['P_SEMI_FG_LV1_BOM_ID'] = 'L1';
        $this->assertSame([["PROJ1_2_DEL_COMP_BOM_SEM{$level}_EXIS", $bindings + ['P_USER_ROLE' => 'RD', 'P_USER' => 'tester']]], $service->calls);
        $this->assertSame(2, $db->table($table)->count());
        $db->table($table)->where('FG_BOM_ID', 'FG')->update(['STATUS_ROW' => 'COM']);
        try {
            $service->delete($scope, ['componentId' => 'COMP', 'no' => '1'], 'tester', 'RD');
            $this->fail('Completed row allowed deletion');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('componentId', $e->errors());
        }
        $this->assertCount(1, $service->calls);
    }

    public function test_lv2_existing_bom_uses_its_delete_procedure(): void
    {
        $db = DB::connection('oracle');
        foreach (['PROJ1_2_DML_SEMI_L1_BOM', 'PROJ1_2_DML_SEMI_L1_BOM_EXIST', 'PROJ1_2_DML_SEMI_L2_COMP_M5', 'PROJ1_2_DML_SEMI_L2_COMP_MATID'] as $table) {
            $db->getSchemaBuilder()->create($table, function (Blueprint $schema) {
                $schema->string('FG_BOM_ID');
                $schema->string('SEMI_FG_LV2_BOM_ID');
            });
        }
        $parents = \Mockery::mock(BomContextService::class);
        $parents->shouldReceive('level')->once()->with(2, 'FG', 'EX', true, true, null)->andReturn(['no' => '1', 'bomId' => 'EX', 'statusRow' => 'INS', 'idStatus' => 'INS']);
        $components = \Mockery::mock(ExistingComponentService::class)->makePartial();
        $components->shouldReceive('callDeleteProcedure')->once()->with('PROJ1_2_DEL_BOM_SEMI_L2_EXIST', ['P_FG_BOM_ID' => 'FG', 'P_SEMI_FG_LV2_BOM_ID_EXIST' => 'EX', 'P_USER_ROLE' => 'RD', 'P_USER' => 'tester']);
        $service = new class($components, $parents) extends ExistingLevelService {
            public function context(int $level, array $input, bool $lock = false): array { return ['fgBomId' => 'FG', 'canWrite' => true]; }
        };
        $service->delete(2, ['componentId' => 'EX', 'no' => '1'], 'tester', 'RD');
    }

    public static function outputCases(): array { return [[1, '', true], [0, '', false], [-1, '', false], [1, 'DB-ERROR', false]]; }

    #[DataProvider('outputCases')]
    public function test_pdo_output_bindings_and_error_handling(int $count, string $error, bool $success): void
    {
        $outputs = [];
        $statement = \Mockery::mock(\PDOStatement::class);
        $statement->shouldReceive('bindValue')->once()->with(':P_FG_BOM_ID', 'FG', \PDO::PARAM_STR)->andReturn(true);
        $statement->shouldReceive('bindParam')->twice()->andReturnUsing(function ($name, &$value, $type, $length) use (&$outputs) {
            $outputs[$name] =& $value;
            return true;
        });
        $statement->shouldReceive('execute')->once()->andReturnUsing(function () use (&$outputs, $count, $error) {
            $outputs[':P_CNT_ROW'] = $count;
            $outputs[':P_ERROR'] = $error;
            return true;
        });
        $pdo = \Mockery::mock(\PDO::class);
        $pdo->shouldReceive('prepare')->once()->with('BEGIN TEST_DELETE(P_FG_BOM_ID => :P_FG_BOM_ID, P_CNT_ROW => :P_CNT_ROW, P_ERROR => :P_ERROR); END;')->andReturn($statement);
        DB::connection('oracle')->setPdo($pdo);
        if (!$success) {
            $this->expectException(ValidationException::class);
            $this->expectExceptionMessage($error ?: 'P_CNT_ROW = 0');
        }
        (new ExistingComponentService)->callDeleteProcedure('TEST_DELETE', ['P_FG_BOM_ID' => ' FG ']);
        if ($success) $this->assertTrue(true);
    }
}
