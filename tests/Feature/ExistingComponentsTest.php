<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\ExistingComponentService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ExistingComponentsTest extends TestCase
{
    private ExistingComponentService $service;
    private array $fgInput = ['fgMaterialId' => 'FG1', 'fgBomId' => 'BFG1', 'mattype' => '5', 'subMattype' => '0', 'componentId' => 'PACK1'];
    private array $rawInput = ['fgMaterialId' => 'FG1', 'fgBomId' => 'BFG1', 'semiFgLv1BomId' => 'BL1', 'masterMaterialId' => 'MASTER4', 'componentId' => 'RAW4'];

    protected function setUp(): void
    {
        parent::setUp();
        (require database_path('migrations/2026_11_29_000001_create_role_button_permissions.php'))->up();
        config(['database.connections.oracle' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '']]);
        DB::purge('oracle');
        $tables = [
            'USER_OBJECTS' => ['OBJECT_NAME', 'STATUS'],
            'PROJ1_2_DML_FG_MATTYPE_1' => ['MATERIAL_ID_FG_1', 'FG_BOM_ID', 'DESC_FG_BOM_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_FG_BOM' => ['MATERIAL_ID_FG_1', 'FG_BOM_ID', 'DESC_FG_BOM_ID', 'STATUS_ROW'],
            'PROJ1_2_FG_COMP_MATID_LS' => ['M5_ID', 'M5_DESCRIPTION'],
            'PROJ1_2_FG_COMP_MATID_MATYP_LS' => ['MATTYPE'],
            'PROJ1_2_FG_COMP_MATID_SUBMT_LS' => ['SUB_MATTYPE', 'DESC_PROD_CAT'],
            'PROJ1_2_MASTER_MATERIAL' => ['MATERIAL_ID', 'MAT_TYPE', 'SUB_TYPE'],
            'PROJ1_2_DML_FG_COMP_MAT_ID' => ['NO', 'FG_BOM_ID', 'COMPONENT_MAT_ID', 'COMP_MAT_ID_DESCRIPTION', 'STATUS_ROW', 'USER_CREATE'],
            'PROJ1_2_DML_SEMI_L1_BOM' => ['FG_BOM_ID', 'SEMI_FG_LV1_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_SEMI_L2_ID' => ['FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'SEMI_FG_LV2_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_SEMI_L2_BOM' => ['FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_SEMI_L1_ID' => ['FG_BOM_ID', 'SEMI_FG_LV1_BOM_ID', 'SEMI_FG_LV1_ID', 'STATUS_ROW'],
            'PROJ1_2_DML_SEMI_L1_COMP_M4' => ['SEMI_FG_LV1_BOM_ID', 'MATERIAL_ID_M4', 'SEARCH_DESCRIPTION', 'STATUS_ROW'],
            'PROJ1_2_COMP_M4_MAT_ID_M4_LS' => ['M4_COMP_M4_ID', 'M4_COMP_M4_DESC'],
            'PROJ1_2_DML_SEMI_L1_M4_COMP_M4' => ['SEMI_FG_LV1_BOM_ID', 'MASTER_MATERIAL_ID_M4', 'COMP_M4_MATERIAL_ID_M4', 'SEARCH_DESCRIPTION', 'STATUS_ROW', 'USER_CREATE'],
            'PROJ1_2_DML_SEMI_L1_M4_COMP_ID' => ['NO', 'STORE_MATERIAL_ID_M4', 'STORE_MATERIAL_ID_M4_DESC', 'FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'SEMI_FG_LV1_BOM_ID', 'MASTER_MATERIAL_ID_M4', 'STATUS_ROW', 'USER_CREATE'],
            'PROJ1_2_TRN_LOG' => ['TABLE_NAME_TRN', 'TYPE_DML_TRN', 'USER_DML_TRN', 'USER_ROLE_DML_TRN', 'TIME_DML_TRN'],
        ];
        foreach ($tables as $table => $columns) {
            DB::connection('oracle')->getSchemaBuilder()->create($table, function (Blueprint $schema) use ($columns) {
                foreach ($columns as $column) $schema->string($column)->nullable();
            });
        }
        foreach (array_merge(array_keys($tables), ['PROJ1_2_SAVE_COMP_BOMFG_ID', 'PROJ1_2_SAVE_COMP_BOM_SL1_M4ID', 'PROJ1_2_SAVE_INSUPD_ETS']) as $object) {
            $this->insert('USER_OBJECTS', ['OBJECT_NAME' => $object, 'STATUS' => 'VALID']);
        }
        $this->insert('PROJ1_2_DML_FG_MATTYPE_1', ['MATERIAL_ID_FG_1' => 'FG1', 'FG_BOM_ID' => 'BFG1', 'DESC_FG_BOM_ID' => 'FG description', 'STATUS_ROW' => 'INS']);
        $this->insert('PROJ1_2_FG_COMP_MATID_MATYP_LS', ['MATTYPE' => '5']);
        $this->insert('PROJ1_2_FG_COMP_MATID_SUBMT_LS', ['SUB_MATTYPE' => '0', 'DESC_PROD_CAT' => 'Packaging']);
        foreach ([['PACK1', '50', '01'], ['PACK2', '51', '01'], ['WRONG4', '40', '01']] as [$id, $type, $subtype]) {
            $this->insert('PROJ1_2_FG_COMP_MATID_LS', ['M5_ID' => $id, 'M5_DESCRIPTION' => 'Description '.$id]);
            $this->insert('PROJ1_2_MASTER_MATERIAL', ['MATERIAL_ID' => $id, 'MAT_TYPE' => $type, 'SUB_TYPE' => $subtype]);
        }
        $this->insert('PROJ1_2_DML_SEMI_L1_BOM', ['FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV1_BOM_ID' => 'BL1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'STATUS_ROW' => 'INS']);
        $this->insert('PROJ1_2_DML_SEMI_L2_BOM', ['FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'STATUS_ROW' => 'INS']);
        $this->insert('PROJ1_2_DML_SEMI_L2_ID', ['FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV2_ID' => 'L2', 'STATUS_ROW' => 'INS']);
        $this->insert('PROJ1_2_DML_SEMI_L1_ID', ['FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV1_BOM_ID' => 'BL1', 'SEMI_FG_LV1_ID' => 'L1', 'STATUS_ROW' => 'INS']);
        $this->insert('PROJ1_2_DML_SEMI_L1_COMP_M4', ['SEMI_FG_LV1_BOM_ID' => 'BL1', 'MATERIAL_ID_M4' => 'MASTER4', 'STATUS_ROW' => 'INS']);
        $this->insert('PROJ1_2_COMP_M4_MAT_ID_M4_LS', ['M4_COMP_M4_ID' => 'RAW4', 'M4_COMP_M4_DESC' => 'Raw description']);
        $this->service = new class extends ExistingComponentService {
            public array $calls = [];
            public bool $contextUnavailableAfterDelete = false;
            public bool $procedureError = false;
            public bool $databaseError = false;
            protected function executeDeleteProcedure(string $procedure, array $bindings): array
            {
                $this->calls[] = [$procedure, $bindings];
                if ($procedure === 'PROJ1_2_DEL_COMP_BOMFG_ID') {
                    $this->assertFgDeleteBindings($bindings);
                    $count = DB::connection('oracle')->table('PROJ1_2_DML_FG_COMP_MAT_ID')
                        ->where('FG_BOM_ID', $bindings['P_FG_BOM_ID'])->where('COMPONENT_MAT_ID', $bindings['P_FG_COMP_MAT_ID'])->delete();
                    DB::connection('oracle')->table('PROJ1_2_TRN_LOG')->insert(['TABLE_NAME_TRN' => 'PROJ1_2_DML_FG_COMP_MAT_ID', 'TYPE_DML_TRN' => 'DELETE']);
                    return ['countRow' => $count, 'error' => ''];
                }
                $level = $procedure === 'PROJ1_2_DEL_COMP_BOM_SEM1_EXIS' ? 1 : 2;
                $table = $level === 1 ? 'PROJ1_2_DML_SEMI_L1_COMP_ID' : 'PROJ1_2_DML_SEMI_L2_COMP_MATID';
                $query = DB::connection('oracle')->table($table)
                    ->where('FG_BOM_ID', $bindings['P_FG_BOM_ID'])
                    ->where('SEMI_FG_LV2_BOM_ID', $bindings['P_SEMI_FG_LV2_BOM_ID']);
                if ($level === 1) $query->where('SEMI_FG_LV1_BOM_ID', $bindings['P_SEMI_FG_LV1_BOM_ID']);
                $query->where($level === 1 ? 'MATERIAL_ID_M4_EXIST' : 'MATERIAL_ID_M5_EXISTING', $bindings[$level === 1 ? 'P_MAT_ID_M4_EXIST' : 'P_MATERIAL_ID_M5_EXIST']);
                return ['countRow' => $query->delete(), 'error' => ''];
            }
            private function assertFgDeleteBindings(array $bindings): void
            {
                \PHPUnit\Framework\Assert::assertSame('FG1', $bindings['P_FG_ID']);
                \PHPUnit\Framework\Assert::assertSame(['P_FG_COMP_MAT_ID', 'P_FG_BOM_ID', 'P_FG_ID', 'P_USER_ROLE', 'P_USER'], array_keys($bindings));
            }
            public function context(string $scope, array $input, bool $lock = false): array
            {
                if ($this->contextUnavailableAfterDelete && collect($this->calls)->contains(fn ($call) => str_starts_with($call[0], 'PROJ1_2_DEL_'))) abort(404);
                return parent::context($scope, $input, $lock);
            }
            protected function execute(string $procedure, array $bindings): void
            {
                $this->calls[] = [$procedure, $bindings];
                if ($procedure === 'PROJ1_2_DEL_COMP_BOM_SL1_M4ID') {
                    DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_M4_COMP_ID')
                        ->where('FG_BOM_ID', $bindings['P_FG_BOM_ID'])->where('SEMI_FG_LV2_BOM_ID', $bindings['P_SEMI_FG_LV2_BOM_ID'])
                        ->where('SEMI_FG_LV1_BOM_ID', $bindings['P_SEMI_FG_LV1_BOM_ID'])->where('MASTER_MATERIAL_ID_M4', $bindings['P_MASTER_MATERIAL_ID_M4'])
                        ->where('STORE_MATERIAL_ID_M4', $bindings['P_STORE_MATERIAL_ID_M4'])->delete();
                }
                if ($procedure === 'PROJ1_2_DEL_COMP_BOM_SL1_M4') {
                    DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_M4_COMP_M4')
                        ->where('SEMI_FG_LV1_BOM_ID', $bindings['P_SEMI_FG_LV1_BOM_ID'])->where('MASTER_MATERIAL_ID_M4', $bindings['P_MASTER_MATERIAL_ID_M4'])
                        ->where('COMP_M4_MATERIAL_ID_M4', $bindings['P_COMP_M4_MATERIAL_ID_M4'])->delete();
                }
                if ($this->databaseError) throw new \PDOException('ORA-20001: DELETE-DATABASE-ERROR');
                if ($this->procedureError && str_starts_with($procedure, 'PROJ1_2_DEL_')) {
                    throw \Illuminate\Validation\ValidationException::withMessages(['componentId' => 'DELETE-FAILED']);
                }
                // Simulate only the known database procedure insert; never contact Oracle in these tests.
                if ($procedure === 'PROJ1_2_SAVE_COMP_BOMFG_ID') {
                    DB::connection('oracle')->table('PROJ1_2_DML_FG_COMP_MAT_ID')->insert([
                        'NO' => '1', 'FG_BOM_ID' => $bindings['P_BOM_FG_ID'], 'COMPONENT_MAT_ID' => $bindings['P_COMPONENT_MAT_ID'],
                        'COMP_MAT_ID_DESCRIPTION' => $bindings['P_COMP_MAT_ID_DESCRIPTION'], 'STATUS_ROW' => 'INS', 'USER_CREATE' => $bindings['P_USER'],
                    ]);
                }
            }
        };
        $this->app->instance(ExistingComponentService::class, $this->service);
        $this->actingAs(new User(['user_login' => 'tester', 'role' => 'user', 'is_active' => true]));
    }

    private function insert(string $table, array $row): void
    {
        DB::connection('oracle')->table($table)->insert($row);
    }

    public function test_semi_lv1_existing_subtypes_use_the_same_master_as_material_choices(): void
    {
        foreach ([
            'PROJ1_2_SEMI_L1_COM_EXS_MAT_LS' => ['MATTYPE'],
            'PROJ1_2_SEMI_L1_COM_EXS_SUB_LS' => ['SUB_MATTYPE'],
            'PROJ1_2_SEMI_L1_COM_EXS_ID_LS' => ['M4_ID', 'M4_DESCRIPTION'],
        ] as $table => $columns) {
            DB::connection('oracle')->getSchemaBuilder()->create($table, function (Blueprint $schema) use ($columns) {
                foreach ($columns as $column) $schema->string($column)->nullable();
            });
        }
        $this->insert('PROJ1_2_SEMI_L1_COM_EXS_MAT_LS', ['MATTYPE' => '4']);
        // The old subtype LOV is intentionally empty; SUB_TYPE is a product subcategory, not the form subtype.
        foreach ([['NOT-AN-ID-PREFIX', '40', '14'], ['SECOND', '40', '09'], ['ANOTHER', '41', '01'], ['WRONG', '50', '01']] as [$id, $type, $subtype]) {
            $this->insert('PROJ1_2_MASTER_MATERIAL', ['MATERIAL_ID' => $id, 'MAT_TYPE' => $type, 'SUB_TYPE' => $subtype]);
            $this->insert('PROJ1_2_SEMI_L1_COM_EXS_ID_LS', ['M4_ID' => $id, 'M4_DESCRIPTION' => 'Raw '.$id]);
        }
        $this->assertSame(['0', '1'], array_column($this->service->filters('semi1')['subMattypes'], 'value'));
        $options = $this->service->options('semi1', ['mattype' => '4', 'subMattype' => '0']);
        $this->assertSame(['NOT-AN-ID-PREFIX', 'SECOND'], array_column($options, 'value'));
        $this->assertSame([], $this->service->options('semi1', ['mattype' => '4', 'subMattype' => '9']));
    }

    public function test_raw_existing_view_and_delete_are_separate_and_delete_get_does_not_mutate(): void
    {
        $this->insert('PROJ1_2_DML_SEMI_L1_M4_COMP_ID', [
            'NO' => '1', 'STORE_MATERIAL_ID_M4' => 'RAW4', 'FG_BOM_ID' => 'BFG1',
            'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV1_BOM_ID' => 'BL1',
            'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'tester',
        ]);
        foreach (['view', 'delete'] as $mode) {
            $this->get(route('existing-components.index', ['scope' => 'raw4', 'mode' => $mode, 'no' => '1'] + $this->rawInput))
                ->assertOk()->assertInertia(fn (\Inertia\Testing\AssertableInertia $page) => $page
                    ->component('ExistingComponents/Select')->where('mode', $mode)->where('selected.code', 'RAW4'));
        }
        $this->assertSame(1, DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_M4_COMP_ID')->count());
        $this->get(route('existing-components.index', ['scope' => 'raw4', 'mode' => 'delete', 'no' => '99'] + $this->rawInput))->assertNotFound();
    }

    public function test_raw_new_form_uses_raw_material_category_subtypes(): void
    {
        DB::connection('oracle')->getSchemaBuilder()->create('PROJ1_2_COMP_SEMI_L1_V', function (Blueprint $schema) {
            foreach (['MATTYPE', 'SUB_MATTYPE', 'DESC_PROD_CAT'] as $column) $schema->string($column)->nullable();
        });
        foreach (['0', '1', '2', '3'] as $code) {
            $this->insert('PROJ1_2_COMP_SEMI_L1_V', ['MATTYPE' => '4', 'SUB_MATTYPE' => $code, 'DESC_PROD_CAT' => 'Raw '.$code]);
        }
        $this->insert('PROJ1_2_COMP_SEMI_L1_V', ['MATTYPE' => '4', 'SUB_MATTYPE' => '0', 'DESC_PROD_CAT' => 'Raw 0']);
        $this->insert('PROJ1_2_COMP_SEMI_L1_V', ['MATTYPE' => '5', 'SUB_MATTYPE' => '9', 'DESC_PROD_CAT' => 'Packaging']);
        $this->app->instance(\App\Http\Controllers\RawChildComponentController::class, new class extends \App\Http\Controllers\RawChildComponentController {
            public function __construct() { $this->uoms = []; }
        });
        $this->get(route('raw-child.form', $this->rawInput))->assertOk()->assertInertia(fn (\Inertia\Testing\AssertableInertia $page) => $page
            ->component('ExistingComponents/RawNew')->has('subMattypes', 4)
            ->where('subMattypes.0.code', '0')->where('subMattypes.0.description', 'Raw 0')
            ->where('subMattypes.1.code', '1')->where('subMattypes.2.code', '2')->where('subMattypes.3.code', '3'));
    }

    public function test_fg_form_and_filtered_options_use_existing_views_and_master_attributes(): void
    {
        $this->get(route('existing-components.index', ['scope' => 'fg'] + $this->fgInput))->assertOk();
        $this->getJson(route('existing-components.options', ['scope' => 'fg'] + $this->fgInput))
            ->assertOk()->assertJsonPath('options.0.value', 'PACK1')->assertJsonCount(1, 'options');
        $this->assertSame([], $this->service->options('fg', ['mattype' => '4', 'subMattype' => '0']));
    }

    public function test_save_uses_master_description_and_rejects_duplicates(): void
    {
        $this->post(route('existing-components.save', ['scope' => 'fg']), $this->fgInput + ['description' => 'FORGED'])->assertRedirect();
        $this->assertSame('PROJ1_2_SAVE_COMP_BOMFG_ID', $this->service->calls[0][0]);
        $this->assertSame('Description PACK1', $this->service->calls[0][1]['P_COMP_MAT_ID_DESCRIPTION']);
        $this->post(route('existing-components.save', ['scope' => 'fg']), $this->fgInput)->assertSessionHasErrors('componentId');
        $this->assertCount(1, $this->service->calls);
    }

    public function test_forged_component_and_foreign_parent_are_rejected_before_save(): void
    {
        $input = array_replace($this->fgInput, ['componentId' => 'WRONG4']);
        $this->post(route('existing-components.save', ['scope' => 'fg']), $input)->assertSessionHasErrors('componentId');
        $this->post(route('existing-components.save', ['scope' => 'fg']), array_replace($this->fgInput, ['fgBomId' => 'FOREIGN']))->assertNotFound();
        $this->assertCount(0, $this->service->calls);
    }

    public function test_completed_fg_cannot_save_or_delete(): void
    {
        $this->service->save('fg', $this->fgInput, 'tester', 'user');
        DB::connection('oracle')->table('PROJ1_2_DML_FG_MATTYPE_1')->update(['STATUS_ROW' => 'COM']);
        $this->post(route('existing-components.save', ['scope' => 'fg']), $this->fgInput)->assertSessionHasErrors('componentId');
        $this->delete(route('existing-components.delete', ['scope' => 'fg']), $this->fgInput + ['no' => '1'])->assertSessionHasErrors('componentId');
        $this->assertSame(1, DB::connection('oracle')->table('PROJ1_2_DML_FG_COMP_MAT_ID')->count());
    }

    public function test_legacy_separate_bom_is_resolved_and_its_exported_status_blocks_save(): void
    {
        DB::connection('oracle')->table('PROJ1_2_DML_FG_MATTYPE_1')->update(['FG_BOM_ID' => null]);
        $this->insert('PROJ1_2_DML_FG_BOM', ['MATERIAL_ID_FG_1' => 'FG1', 'FG_BOM_ID' => 'BFG1', 'STATUS_ROW' => 'INS']);
        $this->assertTrue($this->service->context('fg', $this->fgInput)['canWrite']);
        DB::connection('oracle')->table('PROJ1_2_DML_FG_BOM')->update(['STATUS_ROW' => 'ETS']);
        $this->post(route('existing-components.save', ['scope' => 'fg']), $this->fgInput)->assertSessionHasErrors('componentId');
        $this->assertCount(0, $this->service->calls);
    }

    public function test_delete_removes_only_owned_link_and_writes_audit_log(): void
    {
        $this->service->save('fg', $this->fgInput, 'tester', 'user');
        $this->insert('PROJ1_2_DML_FG_COMP_MAT_ID', ['NO' => '2', 'FG_BOM_ID' => 'OTHER', 'COMPONENT_MAT_ID' => 'PACK1', 'USER_CREATE' => 'tester', 'STATUS_ROW' => 'INS']);
        $this->delete(route('existing-components.delete', ['scope' => 'fg']), $this->fgInput + ['no' => '1'])->assertRedirect();
        $this->assertSame(['OTHER'], DB::connection('oracle')->table('PROJ1_2_DML_FG_COMP_MAT_ID')->pluck('FG_BOM_ID')->all());
        $this->assertSame(1, DB::connection('oracle')->table('PROJ1_2_TRN_LOG')->count());
        $this->assertSame(3, DB::connection('oracle')->table('PROJ1_2_MASTER_MATERIAL')->count());
    }

    public function test_delete_rejects_other_creator_and_completed_link(): void
    {
        $this->service->save('fg', $this->fgInput, 'someone-else', 'user');
        $url = route('existing-components.delete', ['scope' => 'fg']);
        $this->delete($url, $this->fgInput + ['no' => '1'])->assertSessionHasErrors('componentId');
        DB::connection('oracle')->table('PROJ1_2_DML_FG_COMP_MAT_ID')->update(['USER_CREATE' => 'tester', 'STATUS_ROW' => 'COM']);
        $this->delete($url, $this->fgInput + ['no' => '1'])->assertSessionHasErrors('componentId');
        $this->assertSame(1, DB::connection('oracle')->table('PROJ1_2_DML_FG_COMP_MAT_ID')->count());
    }

    public function test_invalid_procedure_disables_flow_and_blocks_direct_post(): void
    {
        DB::connection('oracle')->table('USER_OBJECTS')->where('OBJECT_NAME', 'PROJ1_2_SAVE_COMP_BOMFG_ID')->update(['STATUS' => 'INVALID']);
        $this->assertFalse($this->service->availability('fg')['ready']);
        $this->post(route('existing-components.save', ['scope' => 'fg']), $this->fgInput)->assertSessionHasErrors('componentId');
        $this->assertCount(0, $this->service->calls);
    }

    public function test_raw_material_existing_uses_verified_full_parent_path(): void
    {
        $this->post(route('existing-components.save', ['scope' => 'raw4']), $this->rawInput)->assertRedirect();
        [$procedure, $bindings] = $this->service->calls[0];
        $this->assertSame('PROJ1_2_SAVE_COMP_BOM_SL1_M4ID', $procedure);
        $this->assertSame(['BFG1', 'BL2', 'BL1', 'MASTER4', 'RAW4'], array_map(fn ($key) => $bindings[$key], ['P_FG_BOM_ID', 'P_SEMI_FG_LV2_BOM_ID', 'P_SEMI_FG_LV1_BOM_ID', 'P_MASTER_MATERIAL_ID_M4', 'P_STORE_MATERIAL_ID_M4']));
        $this->post(route('existing-components.save', ['scope' => 'raw4']), array_replace($this->rawInput, ['masterMaterialId' => 'FOREIGN']))->assertNotFound();
        DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L2_BOM')->update(['STATUS_ROW' => 'COM']);
        $this->post(route('existing-components.save', ['scope' => 'raw4']), $this->rawInput)->assertSessionHasErrors('componentId');
        $this->assertCount(1, $this->service->calls);
    }

    public function test_raw_delete_is_scoped_to_master_and_description_comes_from_material_list(): void
    {
        foreach (['MASTER4', 'OTHER4'] as $index => $master) {
            $this->insert('PROJ1_2_DML_SEMI_L1_M4_COMP_ID', ['NO' => (string) ($index + 1), 'FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => $master, 'STORE_MATERIAL_ID_M4' => 'RAW4', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'tester']);
        }
        $this->getJson(route('existing-components.options', ['scope' => 'raw4'] + $this->rawInput))->assertOk()->assertJsonCount(1, 'rows')->assertJsonPath('rows.0.label', 'Raw description');
        $this->delete(route('existing-components.delete', ['scope' => 'raw4']), $this->rawInput + ['no' => '1'])->assertRedirect();
        $this->assertSame(['OTHER4'], DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_M4_COMP_ID')->pluck('MASTER_MATERIAL_ID_M4')->all());
    }
    public function test_admin_deletes_other_creators_raw_links_using_both_procedure_signatures(): void
    {
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin', 'is_active' => true]));
        $this->insert('PROJ1_2_DML_SEMI_L1_M4_COMP_ID', ['NO' => '1', 'FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'STORE_MATERIAL_ID_M4' => 'RAW4', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'someone-else']);
        $this->delete(route('existing-components.delete', ['scope' => 'raw4']), $this->rawInput + ['no' => '1'])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame(['PROJ1_2_DEL_COMP_BOM_SL1_M4ID', [
            'P_STORE_MATERIAL_ID_M4' => 'RAW4', 'P_FG_BOM_ID' => 'BFG1', 'P_SEMI_FG_LV2_BOM_ID' => 'BL2', 'P_SEMI_FG_LV1_BOM_ID' => 'BL1', 'P_MASTER_MATERIAL_ID_M4' => 'MASTER4', 'P_STATUS_ROW' => 'INS', 'P_USER_ROLE' => 'admin', 'P_USER_CREATE' => 'admin3',
        ]], $this->service->calls[0]);
        $this->app->instance(\App\Http\Controllers\RawChildComponentController::class, new class extends \App\Http\Controllers\RawChildComponentController { public function __construct() {} });
        $this->insert('PROJ1_2_DML_SEMI_L1_M4_COMP_M4', ['SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'COMP_M4_MATERIAL_ID_M4' => 'CHILD', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'someone-else']);
        $this->delete(route('raw-child.delete'), $this->rawInput + ['childId' => 'CHILD', 'P_USER_DELETE' => 'forged'])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame(['PROJ1_2_DEL_COMP_BOM_SL1_M4', [
            'P_FG_BOM_ID' => 'BFG1', 'P_SEMI_FG_LV2_BOM_ID' => 'BL2', 'P_SEMI_FG_LV1_BOM_ID' => 'BL1', 'P_MASTER_MATERIAL_ID_M4' => 'MASTER4', 'P_COMP_M4_MATERIAL_ID_M4' => 'CHILD', 'P_STATUS_ROW' => 'INS', 'P_USER_ROLE_DELETE' => 'admin', 'P_USER_DELETE' => 'admin3',
        ]], $this->service->calls[1]);
    }

    public function test_admin_cannot_delete_completed_raw_or_raw_with_exported_parent(): void
    {
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin', 'is_active' => true]));
        $this->insert('PROJ1_2_DML_SEMI_L1_M4_COMP_ID', ['NO' => '1', 'FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'STORE_MATERIAL_ID_M4' => 'RAW4', 'STATUS_ROW' => 'COM', 'USER_CREATE' => 'other']);
        $url = route('existing-components.delete', ['scope' => 'raw4']);
        $this->delete($url, $this->rawInput + ['no' => '1'])->assertSessionHasErrors('componentId');
        DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_M4_COMP_ID')->update(['STATUS_ROW' => 'INS']);
        DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_BOM')->update(['STATUS_ROW' => 'ETS']);
        $this->delete($url, $this->rawInput + ['no' => '1'])->assertSessionHasErrors('componentId');
        $this->assertSame([], $this->service->calls);
    }

    public function test_raw_child_delete_rejects_other_creator_and_completed_rows_even_for_admin(): void
    {
        $this->app->instance(\App\Http\Controllers\RawChildComponentController::class, new class extends \App\Http\Controllers\RawChildComponentController { public function __construct() {} });
        $this->insert('PROJ1_2_DML_SEMI_L1_M4_COMP_M4', ['SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'COMP_M4_MATERIAL_ID_M4' => 'CHILD', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'other']);
        $url = route('raw-child.delete');
        $this->delete($url, $this->rawInput + ['childId' => 'CHILD'])->assertSessionHasErrors('rawDelete');
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin', 'is_active' => true]));
        foreach (['COM', 'ETS'] as $status) {
            DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_M4_COMP_M4')->update(['STATUS_ROW' => $status]);
            $this->delete($url, $this->rawInput + ['childId' => 'CHILD'])->assertSessionHasErrors('rawDelete');
        }
        $this->assertSame([], $this->service->calls);
    }

    public function test_admin_raw_deletes_still_require_each_button_permission(): void
    {
        $this->app->instance(\App\Http\Controllers\RawChildComponentController::class, new class extends \App\Http\Controllers\RawChildComponentController { public function __construct() {} });
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin', 'is_active' => true]));
        DB::table('proj1_2_role_privis_button_npd')->whereIn('button_code', ['B033', 'B036'])->update(['can_admin' => 'N']);
        $this->delete(route('existing-components.delete', ['scope' => 'raw4']), $this->rawInput + ['no' => '1'])->assertForbidden();
        $this->delete(route('raw-child.delete'), $this->rawInput + ['childId' => 'CHILD'])->assertForbidden();
        $this->assertSame([], $this->service->calls);
    }

    public function test_admin_can_delete_other_creators_fg_link_until_fg_is_complete(): void
    {
        $this->insert('PROJ1_2_DML_FG_COMP_MAT_ID', ['NO' => '1', 'FG_BOM_ID' => 'BFG1', 'COMPONENT_MAT_ID' => 'PACK1', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'other']);
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin', 'is_active' => true]));
        DB::table('proj1_2_role_privis_button_npd')->where('button_code', 'B012')->update(['can_admin' => 'N']);
        $this->get(route('existing-components.index', ['scope' => 'fg', 'mode' => 'delete', 'no' => '1'] + $this->fgInput))->assertOk();
        // Completed descendants must not close the FG-level component link.
        DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_BOM')->update(['STATUS_ROW' => 'COM']);
        DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L2_BOM')->update(['STATUS_ROW' => 'COM']);
        $this->assertTrue($this->service->context('fg', $this->fgInput)['canWrite']);
        $url = route('existing-components.delete', ['scope' => 'fg']);
        foreach (['COM', 'ETS'] as $status) {
            DB::connection('oracle')->table('PROJ1_2_DML_FG_MATTYPE_1')->update(['STATUS_ROW' => $status]);
            $this->delete($url, $this->fgInput + ['no' => '1'])->assertSessionHasErrors('componentId');
            $this->assertSame(1, DB::connection('oracle')->table('PROJ1_2_DML_FG_COMP_MAT_ID')->count());
        }
        DB::connection('oracle')->table('PROJ1_2_DML_FG_MATTYPE_1')->update(['STATUS_ROW' => 'INS']);
        $this->delete($url, $this->fgInput + ['no' => '1'])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame(0, DB::connection('oracle')->table('PROJ1_2_DML_FG_COMP_MAT_ID')->count());
    }

    public function test_both_raw_deletes_return_to_the_exact_parent_detail_without_404(): void
    {
        $this->app->instance(\App\Http\Controllers\RawChildComponentController::class, new class extends \App\Http\Controllers\RawChildComponentController { public function __construct() {} });
        $this->app->instance(\App\Http\Controllers\SemiFgLv1BomController::class, new class extends \App\Http\Controllers\SemiFgLv1BomController { public function __construct() { $this->uoms = []; $this->packSubMattypesList = []; } });
        DB::connection('oracle')->getSchemaBuilder()->create('PROJ1_2_COMP_SEMI_L1_V', function (Blueprint $table) {
            $table->string('CODE_SUB_CAT')->nullable(); $table->string('SUB_MATTYPE')->nullable();
        });
        $this->insert('PROJ1_2_DML_SEMI_L1_M4_COMP_ID', ['NO' => '1', 'FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'STORE_MATERIAL_ID_M4' => 'RAW4', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'tester']);
        $this->get(route('existing-components.index', ['scope' => 'raw4', 'mode' => 'delete', 'no' => '1'] + $this->rawInput))->assertOk();
        $response = $this->delete(route('existing-components.delete', ['scope' => 'raw4']), $this->rawInput + ['no' => '1']);
        $response->assertRedirect()->assertSessionHasNoErrors();
        parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $parameters);
        $this->assertSame(['BFG1', 'BL2', 'BL1', 'MASTER4'], array_map(fn ($key) => $parameters[$key], ['fgBomId', 'semiFgLv2BomId', 'semiFgLvBomId', 'componentId']));
        $this->get($response->headers->get('Location'))->assertOk();
        $this->insert('PROJ1_2_DML_SEMI_L1_M4_COMP_M4', ['SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'COMP_M4_MATERIAL_ID_M4' => 'CHILD', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'tester']);
        $response = $this->delete(route('raw-child.delete'), $this->rawInput + ['childId' => 'CHILD', 'semiFgLv2BomId' => 'BL2']);
        $response->assertRedirect()->assertSessionHasNoErrors();
        parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $parameters);
        $this->assertSame(['BFG1', 'BL2', 'BL1', 'MASTER4'], array_map(fn ($key) => $parameters[$key], ['fgBomId', 'semiFgLv2BomId', 'semiFgLvBomId', 'componentId']));
        $this->get($response->headers->get('Location'))->assertOk();
    }

    public static function rawDeleteCases(): array { return [[false], [true]]; }

    #[\PHPUnit\Framework\Attributes\DataProvider('rawDeleteCases')]
    public function test_raw_success_does_not_lookup_context_after_delete(bool $isNew): void
    {
        [$url, $input, $table] = $this->prepareRawDelete($isNew);
        $this->service->contextUnavailableAfterDelete = true;
        $this->delete($url, $input)->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame(0, DB::connection('oracle')->table($table)->count());
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('rawDeleteCases')]
    public function test_raw_procedure_error_rolls_back_deletion_and_preserves_selection(bool $isNew): void
    {
        [$url, $input, $table] = $this->prepareRawDelete($isNew);
        $this->service->procedureError = true;
        $form = '/raw-delete-confirmation';
        $this->from($form)->delete($url, $input)->assertRedirect($isNew ? route('packmaterial.semi-fg-lv1-bom.new', ['actionMode' => 'view', 'levelMaterialId' => 'L1', 'referentMaterialId' => 'FG1', 'componentId' => 'MASTER4', 'fgMaterialId' => 'FG1', 'fgBomId' => 'BFG1', 'semiFgLvBomId' => 'BL1', 'semiFgLv2BomId' => 'BL2']) : $form)
            ->assertSessionHasErrors([$isNew ? 'rawDelete' : 'componentId' => 'DELETE-FAILED'])->assertSessionHasInput('masterMaterialId', 'MASTER4');
        $this->assertSame(1, DB::connection('oracle')->table($table)->count());
    }

    private function prepareRawDelete(bool $isNew): array
    {
        $this->app->instance(\App\Http\Controllers\RawChildComponentController::class, new class extends \App\Http\Controllers\RawChildComponentController { public function __construct() {} });
        if ($isNew) {
            $table = 'PROJ1_2_DML_SEMI_L1_M4_COMP_M4';
            $this->insert($table, ['SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'COMP_M4_MATERIAL_ID_M4' => 'CHILD', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'tester']);
            return [route('raw-child.delete'), $this->rawInput + ['childId' => 'CHILD'], $table];
        }
        $table = 'PROJ1_2_DML_SEMI_L1_M4_COMP_ID';
        $this->insert($table, ['NO' => '1', 'FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV1_BOM_ID' => 'BL1', 'MASTER_MATERIAL_ID_M4' => 'MASTER4', 'STORE_MATERIAL_ID_M4' => 'RAW4', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'tester']);
        return [route('existing-components.delete', ['scope' => 'raw4']), $this->rawInput + ['no' => '1'], $table];
    }

    public function test_fg_new_delete_checks_live_fg_status_before_calling_procedure(): void
    {
        $controller = new class extends \App\Http\Controllers\FgBomController {
            public array $deletions = [];
            public function __construct() {}
            protected function deleteFgComponentBom(array $data, ?string $userLogin = null, ?string $userRole = null): array
            {
                $this->deletions[] = $data;
                return [];
            }
        };
        $this->app->instance(\App\Http\Controllers\FgBomController::class, $controller);
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin', 'is_active' => true]));
        $input = ['fgMaterialId' => 'FG1', 'fgBomId' => 'BFG1', 'componentId' => 'NEW5', 'backMaterialId' => 'FG1'];
        $url = route('packmaterial.fg-bom.delete');
        foreach (['COM', 'ETS'] as $status) {
            DB::connection('oracle')->table('PROJ1_2_DML_FG_MATTYPE_1')->update(['STATUS_ROW' => $status]);
            $this->delete($url, $input)->assertSessionHasErrors('componentId');
        }
        $this->assertSame([], $controller->deletions);
        DB::connection('oracle')->table('PROJ1_2_DML_FG_MATTYPE_1')->update(['STATUS_ROW' => 'INS']);
        DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L2_BOM')->update(['STATUS_ROW' => 'COM']);
        DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L1_BOM')->update(['STATUS_ROW' => 'COM']);
        $this->delete($url, array_replace($input, ['fgBomId' => 'FOREIGN']))->assertNotFound();
        $this->delete($url, $input)->assertRedirect(route('product.view', ['materialId' => 'FG1']))->assertSessionHasNoErrors();
        $this->assertCount(1, $controller->deletions);
        $this->assertSame('BFG1', $controller->deletions[0]['fgBomId']);
    }

    public function test_raw_new_delete_trace_separates_procedure_error_from_committed_redirect(): void
    {
        [$url, $input, $table] = $this->prepareRawDelete(true);
        \Illuminate\Support\Facades\Log::spy();
        $this->service->procedureError = true;
        $this->from('/confirmation')->delete($url, $input)->assertSessionHasErrors('rawDelete');
        \Illuminate\Support\Facades\Log::shouldHaveReceived('warning')->withArgs(fn ($event, $context) => $event === 'raw-child.delete.failed' && $context['stage'] === 'procedure')->once();
        \Illuminate\Support\Facades\Log::shouldNotHaveReceived('info', ['raw-child.delete.committed', \Mockery::any()]);
        $this->assertSame(1, DB::connection('oracle')->table($table)->count());
        $this->service->procedureError = false;
        $response = $this->delete($url, $input)->assertRedirect()->assertSessionHasNoErrors();
        $traceId = $response->headers->get('X-Raw-Child-Delete-Trace');
        $this->assertNotEmpty($traceId);
        $response->assertSessionHas('rawChildDeleteTrace', $traceId);
        \Illuminate\Support\Facades\Log::shouldHaveReceived('info')->withArgs(fn ($event, $context) => $event === 'raw-child.delete.committed' && $context['traceId'] === $traceId && $context['redirect'] === $response->headers->get('Location'))->once();
    }

    public function test_raw_new_parent_404_logs_the_failure_stage_without_calling_delete(): void
    {
        [$url, $input, $table] = $this->prepareRawDelete(true);
        \Illuminate\Support\Facades\Log::spy();
        $this->delete($url, array_replace($input, ['masterMaterialId' => 'MISSING']))->assertNotFound();
        \Illuminate\Support\Facades\Log::shouldHaveReceived('warning')->withArgs(fn ($event, $context) => $event === 'raw-child.delete.failed' && $context['stage'] === 'resolve-parent')->once();
        \Illuminate\Support\Facades\Log::shouldHaveReceived('warning')->withArgs(fn ($event, $context) => $event === 'raw-child.flow.not-found' && $context['route'] === 'raw-child.delete' && $context['traceId'] !== null && count($context['origin']) > 0)->once();
        $this->assertSame([], $this->service->calls);
        $this->assertSame(1, DB::connection('oracle')->table($table)->count());
    }

    public function test_missing_raw_child_confirmation_returns_to_live_parent_with_original_error(): void
    {
        [$url, $input, $table] = $this->prepareRawDelete(true);
        DB::connection('oracle')->table($table)->delete();
        $this->withSession(['errors' => (new \Illuminate\Support\ViewErrorBag)->put('default', new \Illuminate\Support\MessageBag(['delete' => 'ORIGINAL-ERROR']))]);
        $response = $this->get(route('raw-child.form', $input + ['actionMode' => 'delete']));
        $response->assertRedirect()->assertSessionHasErrors(['rawDelete' => 'ORIGINAL-ERROR']);
        $this->assertStringContainsString('/packmaterial/semi-fg-lv1-bom?', $response->headers->get('Location'));
        $this->assertSame([], $this->service->calls);
    }

    public function test_admin_can_delete_semi_existing_components_from_both_levels(): void
    {
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin', 'is_active' => true]));
        DB::connection('oracle')->getSchemaBuilder()->create('USER_ARGUMENTS', function (Blueprint $table) { $table->string('OBJECT_NAME'); $table->string('ARGUMENT_NAME'); });
        $this->insert('USER_ARGUMENTS', ['OBJECT_NAME' => 'PROJ1_2_SAVE_COMP_BOM_SEML1_ID', 'ARGUMENT_NAME' => 'P_SEMI_FG_LV1_BOM_ID']);
        foreach ([
            ['semi1', 'PROJ1_2_DML_SEMI_L1_COMP_ID', 'MATERIAL_ID_M4_EXIST', 'PROJ1_2_SEMI_L1_COM_EXS', 'PROJ1_2_SAVE_COMP_BOM_SEML1_ID'],
            ['semi2', 'PROJ1_2_DML_SEMI_L2_COMP_MATID', 'MATERIAL_ID_M5_EXISTING', 'PROJ1_2_SEMI_L2_COM_EXS', 'PROJ1_2_SAVE_COMP_BOM_SEML2_ID'],
        ] as [$scope, $table, $id, $prefix, $procedure]) {
            DB::connection('oracle')->getSchemaBuilder()->create($table, function (Blueprint $schema) use ($id) {
                foreach (['NO', 'FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'SEMI_FG_LV1_BOM_ID', $id, 'USER_CREATE', 'STATUS_ROW'] as $column) $schema->string($column)->nullable();
            });
            foreach ([$table, $prefix.'_ID_LS', $prefix.'_MAT_LS', $prefix.'_SUB_LS', $prefix.'_CAT_LS', $procedure] as $object) $this->insert('USER_OBJECTS', ['OBJECT_NAME' => $object, 'STATUS' => 'VALID']);
            $this->insert($table, ['NO' => '1', 'FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'SEMI_FG_LV1_BOM_ID' => 'BL1', $id => 'EXIST', 'USER_CREATE' => 'other', 'STATUS_ROW' => 'INS']);
            $input = ['fgMaterialId' => 'FG1', 'fgBomId' => 'BFG1', 'semiFgLv2BomId' => 'BL2', 'semiFgLv1BomId' => 'BL1', 'no' => '1', 'componentId' => 'EXIST'];
            $this->delete(route('existing-components.delete', ['scope' => $scope]), $input)->assertRedirect()->assertSessionHasNoErrors();
            $this->assertSame(0, DB::connection('oracle')->table($table)->count());
        }
    }

    public function test_lv2_new_delete_rejects_procedure_noop_and_returns_exact_owner_on_success(): void
    {
        $table = 'PROJ1_2_DML_SEMI_L2_COMP_M5';
        DB::connection('oracle')->getSchemaBuilder()->create($table, function (Blueprint $schema) {
            foreach (['FG_BOM_ID', 'SEMI_FG_LV2_BOM_ID', 'MATERIAL_ID_M5', 'STATUS_ROW', 'USER_CREATE'] as $column) $schema->string($column)->nullable();
        });
        $this->insert($table, ['FG_BOM_ID' => 'BFG1', 'SEMI_FG_LV2_BOM_ID' => 'BL2', 'MATERIAL_ID_M5' => 'CHILD5', 'STATUS_ROW' => 'INS', 'USER_CREATE' => 'tester']);
        $controller = new class extends \App\Http\Controllers\SemiFgLv2BomController {
            public bool $deleteRow = false;
            public function __construct() {}
            protected function deleteSemiFgLv2ComponentBom(array $data, ?string $userLogin = null, ?string $userRole = null): array {
                if ($this->deleteRow) DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L2_COMP_M5')->where('FG_BOM_ID', $data['fgBomId'])->where('SEMI_FG_LV2_BOM_ID', $data['semiFgLvBomId'])->where('MATERIAL_ID_M5', $data['componentId'])->delete();
                return [];
            }
        };
        $this->app->instance(\App\Http\Controllers\SemiFgLv2BomController::class, $controller);
        $input = ['fgMaterialId' => 'FG1', 'fgBomId' => 'BFG1', 'semiFgLvBomId' => 'BL2', 'componentId' => 'CHILD5', 'levelMaterialId' => 'WRONG', 'components' => [['code' => 'CHILD5']]];
        $this->delete(route('packmaterial.semi-fg-lv2-bom.component.delete'), $input)->assertSessionHasErrors('delete');
        $this->assertSame(1, DB::connection('oracle')->table($table)->count());
        $controller->deleteRow = true;
        $this->delete(route('packmaterial.semi-fg-lv2-bom.component.delete'), $input)->assertRedirect(route('material-levels.semi-fg-lv2.new', ['mode' => 'view', 'levelMaterialId' => 'L2', 'fgMaterialId' => 'FG1', 'referentMaterialId' => 'FG1', 'fgBomId' => 'BFG1', 'levelBomId' => 'BL2']))->assertSessionHasNoErrors();
        $this->assertSame(0, DB::connection('oracle')->table($table)->count());
        $this->delete(route('packmaterial.semi-fg-lv2-bom.component.delete'), $input)->assertRedirect()->assertSessionHasNoErrors()->assertSessionHas('message', 'ไม่พบ Component นี้ใน BOM แล้ว กรุณาตรวจสอบรายการล่าสุด');
    }

    public function test_raw_new_database_error_returns_parent_instead_of_deleted_confirmation(): void
    {
        [$url, $input, $table] = $this->prepareRawDelete(true);
        $this->service->databaseError = true;
        $response = $this->from('/raw-child-components?actionMode=delete&childId=CHILD')->delete($url, $input);
        $response->assertRedirect()->assertSessionHas('error');
        $this->assertStringContainsString('/packmaterial/semi-fg-lv1-bom?', $response->headers->get('Location'));
        $this->assertSame(1, DB::connection('oracle')->table($table)->count());
    }

    public function test_lv2_empty_database_list_does_not_restore_old_request_components(): void
    {
        DB::connection('oracle')->getSchemaBuilder()->create('PROJ1_2_DML_SEMI_L2_COMP_M5', function (Blueprint $schema) {
            foreach (['NO', 'MATERIAL_ID_M5', 'SEARCH_DESCRIPTION', 'FULL_DESCRIPTION_EN', 'FULL_DESCRIPTION_TH', 'SEMI_FG_LV2_BOM_ID', 'SITE', 'UOM', 'STATUS_ROW', 'USER_ROLE', 'USER_CREATE', 'CREATE_DATE', 'USER_UPDATE', 'UPDATE_DATE'] as $column) $schema->string($column)->nullable();
        });
        $controller = new class extends \App\Http\Controllers\MaterialLevelController {
            public function __construct() { $this->mattypes = []; $this->subMattypes = []; $this->uoms = []; }
            protected function baseInput(\Illuminate\Http\Request $request, string $table, string $mattype, string $subMattype): array {
                return ['mode' => 'view', 'fgMaterialId' => 'FG1', 'fgBomId' => 'BFG1', 'levelMaterialId' => 'L2', 'levelBomId' => 'BL2', 'materialId' => 'L2'];
            }
            protected function fetchSubMattypesFromView(string $viewName, array $fallback = []): array { return []; }
            protected function loadSemiFgLv2BomById(?string $id): ?array { return null; }
            protected function loadSemiFgLv2ByMaterialId(?string $id): ?array { return null; }
            protected function loadSemiFgLv2ByFgBomId(?string $id): ?array { return null; }
        };
        $request = \Illuminate\Http\Request::create('/material-levels/semi-fg-lv2', 'GET', ['levelBomId' => 'BL2', 'referentMaterialId' => 'FG1', 'components' => [['code' => 'DELETED-CHILD']]]);
        $response = $controller->semiFgLevel2($request)->toResponse($request);
        $this->assertSame([], $response->getOriginalContent()->getData()['page']['props']['components']);
    }

}
