<?php

namespace Tests\Feature;

use App\Http\Controllers\RequestFormController;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class GtinRequestSourcesTest extends TestCase
{
    public function test_gtin_lists_use_material_view_and_filter_brand_and_mat_type_without_startup(): void
    {
        config(['database.default' => 'oracle', 'database.connections.oracle' => [
            'driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '',
        ]]);
        DB::purge('oracle');
        $pdo = DB::connection('oracle')->getPdo();
        $pdo->exec("CREATE TABLE PROJ1_BRAND_GTIN_V (brand TEXT);
            CREATE TABLE PROJ1_MATTYPE_V (mat_type TEXT, mat_type_description TEXT);
            CREATE TABLE PROJ1_MATERIAL_ID_V (material_id TEXT, brand TEXT, mat_type TEXT);
            CREATE TABLE proj1_trading_unit (trading_unit TEXT, type_gtin_unit TEXT);
            INSERT INTO PROJ1_BRAND_GTIN_V VALUES ('BR');
            INSERT INTO PROJ1_MATTYPE_V VALUES ('10', 'FG');
            INSERT INTO PROJ1_MATERIAL_ID_V VALUES ('MATCH', 'BR', '10'), ('OTHER', 'BR', '20'), ('FOREIGN', 'ZZ', '10');
            INSERT INTO proj1_trading_unit VALUES ('Box', '2'), ('Pcs', '1');");
        $request = Request::create('/request', 'GET', ['brand' => 'BR', 'mattype' => '10', 'P_USER' => 'forged']);
        $request->setUserResolver(fn () => new User(['user_login' => 'tester']));
        $response = (new RequestFormController)->view($request)->toResponse($request);
        $props = $response->getOriginalContent()->getData()['page']['props'];
        $this->assertSame([['code' => 'BR']], $props['brand']);
        $this->assertSame([['code' => '10', 'name' => '10 - FG']], $props['mattype']);
        $this->assertSame([['material_id' => 'MATCH']], $props['materials']);
        $this->assertSame([['unit' => 'Box', 'type' => '2']], $props['tradingUnits']);
    }
}
