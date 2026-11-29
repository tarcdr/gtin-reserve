<?php

namespace Tests\Feature;

use App\Http\Controllers\BusinessSupplyController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\RawChildComponentController;
use App\Http\Controllers\SemiFgLv1BomController;
use App\Http\Middleware\EnsureButtonPermission;
use App\Models\User;
use App\Services\ButtonPermissionService;
use App\Services\RoleService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class RoleButtonPermissionTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:']);
        DB::purge('sqlite');
        (require database_path('migrations/2026_11_29_000001_create_role_button_permissions.php'))->up();
        Schema::create('proj1_2_role', fn (Blueprint $table) => $table->string('ROLE_NAME'));
        foreach (['ADMIN', 'RD', 'PUR', 'SC', 'NPD', 'GTIN', 'OTH'] as $name) {
            DB::table('proj1_2_role')->insert(['ROLE_NAME' => $name]);
        }
    }

    public function test_matrix_matches_reference_and_migration_preserves_existing_restrictions(): void
    {
        $this->assertSame(39, DB::table('proj1_2_role_privis_button_npd')->count());
        $this->assertSame(22, DB::table('proj1_2_role_privis_button_bs')->count());
        foreach (config('button_permissions.roles') as $role) {
            $permissions = app(ButtonPermissionService::class)->forUser(new User(['role' => $role]));
            $this->assertCount(61, $permissions);
            $this->assertNotContains(false, $permissions);
        }
        DB::table('proj1_2_role_privis_button_bs')->where('button_code', 'BS001')->update(['can_npd' => 'N']);
        (require database_path('migrations/2026_11_29_000001_create_role_button_permissions.php'))->up();
        $this->assertFalse(app(ButtonPermissionService::class)->forUser(new User(['role' => ' NPD ']))['BS001']);
        $this->assertTrue(app(ButtonPermissionService::class)->forUser(new User(['role' => 'GTIN']))['BS001']);
    }

    public function test_other_role_falls_back_to_oth_and_missing_rows_deny(): void
    {
        DB::table('proj1_2_role_privis_button_npd')->where('button_code', 'B001')->update(['can_oth' => 'N']);
        DB::table('proj1_2_role_privis_button_npd')->where('button_code', 'B002')->delete();
        $permissions = app(ButtonPermissionService::class)->forUser(new User(['role' => 'legacy-role']));
        $this->assertFalse($permissions['B001']);
        $this->assertFalse($permissions['B002']);
        $this->assertTrue($permissions['B003']);
        $this->assertNotContains(true, app(ButtonPermissionService::class)->forUser(null));
    }

    public function test_denied_action_is_blocked_before_controller_and_does_not_trust_client_code(): void
    {
        Route::middleware(['web', 'auth', EnsureButtonPermission::class])
            ->get('/_permissions/generate', fn () => response('generated'))->name('business-supply.generate');
        $this->actingAs(new User(['user_login' => 'npd-test', 'role' => 'NPD']));
        DB::table('proj1_2_role_privis_button_bs')->where('button_code', 'BS001')->update(['can_npd' => 'N']);
        $this->get('/_permissions/generate?permission=BS002')->assertForbidden();
        DB::table('proj1_2_role_privis_button_bs')->where('button_code', 'BS001')->update(['can_npd' => 'Y']);
        $this->get('/_permissions/generate')->assertOk()->assertSee('generated');
    }

    public function test_current_permissions_are_shared_with_the_page_on_each_request(): void
    {
        Route::middleware(['web', 'auth'])->get('/_permissions/page', fn () => Inertia::render('Dashboard'));
        $this->actingAs(new User(['user_login' => 'gtin-test', 'role' => 'GTIN']));
        DB::table('proj1_2_role_privis_button_bs')->where('button_code', 'BS001')->update(['can_gtin' => 'N']);
        $this->get('/_permissions/page')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('auth.buttonPermissions.BS001', false)
            ->where('auth.buttonPermissions.BS002', true));
        $this->getJson(route('export-to-sap.access'))->assertOk()->assertJsonPath('buttonPermissions.BS001', false);
        DB::table('proj1_2_role_privis_button_bs')->where('button_code', 'BS001')->update(['can_gtin' => 'Y']);
        $this->get('/_permissions/page')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('auth.buttonPermissions.BS001', true));
        $this->getJson(route('export-to-sap.access'))->assertOk()->assertJsonPath('buttonPermissions.BS001', true);
    }

    public function test_admin_is_also_subject_to_button_matrix(): void
    {
        DB::table('proj1_2_role_privis_button_bs')->where('button_code', 'BS006')->update(['can_admin' => 'N']);
        $this->actingAs(new User(['user_login' => 'admin-test', 'role' => 'ADMIN']));
        $this->app->instance(BusinessSupplyController::class, new class extends BusinessSupplyController
        {
            public function __construct() {}
        });
        $this->delete(route('business-supply.existing.delete'))->assertForbidden();
    }

    public function test_direct_mutations_cannot_bypass_new_and_existing_component_permissions(): void
    {
        $this->actingAs(new User(['user_login' => 'rd-test', 'role' => 'RD']));
        $this->app->instance(BusinessSupplyController::class, new class extends BusinessSupplyController
        {
            public function __construct() {}
        });
        $this->app->instance(SemiFgLv1BomController::class, new class extends SemiFgLv1BomController
        {
            public function __construct() {}
        });
        $this->app->instance(RawChildComponentController::class, new class extends RawChildComponentController
        {
            public function __construct() {}
        });
        foreach (['BS010', 'BS011', 'BS016', 'BS020'] as $code) {
            DB::table('proj1_2_role_privis_button_bs')->where('button_code', $code)->update(['can_rd' => 'N']);
        }
        $this->patch(route('business-supply.create-component.save'), ['actionMode' => 'delete'])->assertForbidden();
        $this->patch(route('business-supply.edit-component.save'), ['actionMode' => 'edit'])->assertForbidden();
        $this->patch(route('business-supply.create-material-id.save'), ['actionMode' => 'delete'])->assertForbidden();
        $this->patch(route('business-supply.create-material-id.save'), ['actionMode' => 'create'])->assertForbidden();
        DB::table('proj1_2_role_privis_button_npd')->where('button_code', 'B027')->update(['can_rd' => 'N']);
        $this->delete(route('packmaterial.semi-fg-lv1-bom.component.delete'))->assertForbidden();
        DB::table('proj1_2_role_privis_button_npd')->where('button_code', 'B036')->update(['can_rd' => 'N']);
        $this->delete(route('raw-child.delete'))->assertForbidden();
    }

    public function test_material_lookup_keeps_view_and_delete_independent_of_next_permission(): void
    {
        $this->actingAs(new User(['user_login' => 'npd-test', 'role' => 'NPD']));
        $this->app->instance(BusinessSupplyController::class, new class extends BusinessSupplyController
        {
            public function __construct() {}

            public function materialIdOptions(Request $request): JsonResponse
            {
                return response()->json(['materialOptions' => []]);
            }

            public function materialIdDetail(Request $request): JsonResponse
            {
                return response()->json(['material' => []]);
            }
        });
        DB::table('proj1_2_role_privis_button_bs')->whereIn('button_code', ['BS015', 'BS016', 'BS017'])->update(['can_npd' => 'N']);
        foreach (['BS015', 'BS016', 'BS017'] as $code) {
            DB::table('proj1_2_role_privis_button_bs')->where('button_code', $code)->update(['can_npd' => 'Y']);
            $this->getJson(route('business-supply.create-material-id.options'))->assertOk();
            $this->getJson(route('business-supply.create-material-id.detail'))->assertOk();
            DB::table('proj1_2_role_privis_button_bs')->where('button_code', $code)->update(['can_npd' => 'N']);
        }
        $this->getJson(route('business-supply.create-material-id.options'))->assertForbidden();
        $this->getJson(route('business-supply.create-material-id.detail'))->assertForbidden();
    }

    public function test_b038_rename_preserves_b027_and_all_configured_permissions(): void
    {
        $table = 'proj1_2_role_privis_button_npd';
        DB::table($table)->where('button_code', 'B038')->update([
            'button_name' => 'button_Semi_FG_LV1_Comp_New_Del', 'can_npd' => 'N', 'can_rd' => 'N',
        ]);
        $before = (array) DB::table($table)->where('button_code', 'B038')->first();
        $migration = require database_path('migrations/2026_11_29_000002_rename_b038_button.php');
        $migration->up();
        $migration->up();
        $after = (array) DB::table($table)->where('button_code', 'B038')->first();
        $this->assertSame('button_Semi_FG_LV1_Comp_New_Del2', $after['button_name']);
        unset($before['button_name'], $after['button_name']);
        $this->assertSame($before, $after);
        $this->assertSame('button_Semi_FG_LV1_Comp_New_Del', DB::table($table)->where('button_code', 'B027')->value('button_name'));
    }

    public function test_permissions_read_rows_without_schema_discovery_and_missing_objects_deny(): void
    {
        DB::table('proj1_2_role_privis_button_bs')->where('button_code', 'BS001')->update(['can_npd' => ' N ']);
        Schema::drop('proj1_2_role_privis_button_npd');
        Schema::shouldReceive('hasTable')->never();
        $permissions = app(ButtonPermissionService::class)->forUser(new User(['role' => ' NPD ']));
        $this->assertFalse($permissions['BS001']);
        $this->assertTrue($permissions['BS002']);
        $this->assertFalse($permissions['B001']);
    }

    public function test_role_list_uses_role_name_and_refreshes_without_static_fallback(): void
    {
        DB::table('proj1_2_role')->delete();
        foreach ([' QA ', 'qa', 'GTIN', ' ', 'OTH'] as $role) {
            DB::table('proj1_2_role')->insert(['ROLE_NAME' => $role]);
        }
        $roles = app(RoleService::class);
        $this->assertSame(['qa', 'gtin', 'oth'], $roles->names());
        DB::table('proj1_2_role')->where('ROLE_NAME', 'GTIN')->delete();
        $this->assertSame(['qa', 'oth'], $roles->names());
        DB::table('proj1_2_role')->delete();
        $this->assertSame([], $roles->names());
    }

    public function test_b001_uses_can_admin_and_blocks_real_fg_save_route(): void
    {
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'ADMIN']));
        $this->app->instance(ProductController::class, new class extends ProductController
        {
            public function __construct() {}
        });
        DB::table('proj1_2_role_privis_button_npd')->where('button_code', 'B001')->update(['CAN_ADMIN' => 'N']);
        $this->getJson(route('export-to-sap.access'))->assertJsonPath('buttonPermissions.B001', false);
        $this->patchJson(route('product.create'))->assertForbidden();
        DB::table('proj1_2_role_privis_button_npd')->where('button_code', 'B001')->update(['CAN_ADMIN' => 'Y']);
        $this->getJson(route('export-to-sap.access'))->assertJsonPath('buttonPermissions.B001', true);
        // With Y, the request reaches normal form validation rather than being denied.
        $this->patchJson(route('product.create'))->assertUnprocessable()->assertJsonValidationErrors('brand');
    }

    public function test_only_confirmed_privis_tables_are_used_even_if_old_privs_table_exists(): void
    {
        Schema::create('proj1_2_role_privs_button_npd', function (Blueprint $table) {
            $table->string('BUTTON_CODE');
            $table->char('CAN_ADMIN', 1);
        });
        DB::table('proj1_2_role_privs_button_npd')->insert(['BUTTON_CODE' => 'B001', 'CAN_ADMIN' => 'Y']);
        DB::table('proj1_2_role_privis_button_npd')->where('button_code', 'B001')->update(['CAN_ADMIN' => 'N', 'CAN_RD' => 'Y']);
        $service = app(ButtonPermissionService::class);
        $this->assertFalse($service->forUser(new User(['role' => 'ADMIN']))['B001']);
        $this->assertTrue($service->forUser(new User(['role' => 'RD']))['B001']);
        Schema::drop('proj1_2_role_privis_button_npd');
        $this->assertFalse($service->forUser(new User(['role' => 'ADMIN']))['B001']);
    }

    public function test_legacy_column_migration_preserves_existing_can_values(): void
    {
        Schema::create('legacy_permissions', function (Blueprint $table) {
            $table->string('button_code');
            $table->char('admin', 1);
            $table->char('rd', 1);
            $table->char('can_admin', 1);
        });
        DB::table('legacy_permissions')->insert(['button_code' => 'B001', 'admin' => 'Y', 'rd' => 'N', 'can_admin' => 'N']);
        config(['button_permissions.tables' => ['legacy_permissions' => ['B001' => 'button_FG_Save']]]);
        $migration = require database_path('migrations/2026_11_29_000003_add_can_role_permission_columns.php');
        $migration->up();
        $migration->up();
        $row = DB::table('legacy_permissions')->first();
        $this->assertSame('N', $row->can_admin);
        $this->assertSame('N', $row->can_rd);
        $this->assertSame('Y', $row->admin);
    }

    public function test_create_and_update_accept_master_roles_including_oth_and_reject_absent_roles(): void
    {
        Schema::create('proj1_user', function (Blueprint $table) {
            $table->string('user_login')->primary();
            $table->string('employee_id')->nullable();
            $table->string('employee_name');
            $table->string('role');
            $table->boolean('is_active');
            $table->string('password');
            $table->timestamp('DATE_CREATE')->nullable();
        });
        $this->actingAs(new User(['user_login' => 'manager', 'role' => 'ADMIN']));
        DB::table('proj1_2_role')->insert(['ROLE_NAME' => ' QA ']);
        foreach (['NPD', 'GTIN', 'OTH', 'QA'] as $role) {
            $login = strtolower($role).'-test';
            $this->post(route('admin.users.store'), [
                'user_login' => $login, 'employee_id' => $login, 'employee_name' => 'Test',
                'role' => $role, 'is_active' => true, 'password' => 'password123', 'password_confirmation' => 'password123',
            ])->assertSessionHasNoErrors()->assertRedirect();
            $this->assertDatabaseHas('proj1_user', ['user_login' => $login, 'role' => strtolower($role)]);
            $this->patch(route('admin.users.update', $login), [
                'employee_name' => 'Updated', 'role' => $role === 'NPD' ? 'GTIN' : 'NPD', 'is_active' => true,
            ])->assertSessionHasNoErrors();
        }
        Schema::create('proj1_2_employees', function (Blueprint $table) {
            $table->string('code');
            $table->string('first_name');
            $table->string('last_name');
        });
        $this->get(route('admin.users.index'))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('roles', ['admin', 'rd', 'pur', 'sc', 'npd', 'gtin', 'oth', 'qa']));
        DB::table('proj1_2_role')->where('ROLE_NAME', ' QA ')->delete();
        $this->patch(route('admin.users.update', 'qa-test'), [
            'employee_name' => 'Test', 'role' => 'QA', 'is_active' => true,
        ])->assertSessionHasErrors('role');
        $this->patch(route('admin.users.update', 'npd-test'), [
            'employee_name' => 'Test', 'role' => 'not-in-master', 'is_active' => true,
        ])->assertSessionHasErrors('role');
    }
}
