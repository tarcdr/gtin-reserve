<?php

namespace Tests\Feature;

use App\Http\Controllers\RequestFormController;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia;
use PDO;
use PDOStatement;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class GtinConfirmErrorTest extends TestCase
{
    public static function procedureResults(): array
    {
        return [['TEST', 'TEST'], ['ERR-001', 'ERR-001'], [null, null], ['   ', null]];
    }

    #[DataProvider('procedureResults')]
    public function test_confirm_error_survives_background_poll_and_reaches_real_report_once(?string $output, ?string $expected): void
    {
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:']);
        DB::purge('sqlite');
        $connection = DB::connection();
        $connection->getPdo()->sqliteCreateFunction('to_date', fn ($value, $format) => $value);
        $connection->getSchemaBuilder()->create('proj1_gtin', function (Blueprint $table) {
            $table->string('material_id');
            $table->string('status_gtin');
            $table->string('last_update')->nullable();
        });
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin']));
        $this->app->instance(RequestFormController::class, new class extends RequestFormController
        {
            public function __construct() {}

            protected function resolveProcedureErrorMessage(?string $error): string
            {
                return trim((string) $error);
            }
        });
        $pdo = $this->createMock(PDO::class);
        $statement = new class($output) extends PDOStatement
        {
            public array $values = [];

            public array $binding = [];

            private mixed $error;

            public bool $executed = false;

            public function __construct(private ?string $output) {}

            public function bindValue(string|int $param, mixed $value, int $type = PDO::PARAM_STR): bool
            {
                $this->values[$param] = $value;

                return true;
            }

            public function bindParam(string|int $param, mixed &$var, int $type = PDO::PARAM_STR, int $maxLength = 0, mixed $driverOptions = null): bool
            {
                $this->binding = [$param, $type, $maxLength];
                $this->error = &$var;

                return true;
            }

            public function execute(?array $params = null): bool
            {
                $this->executed = true;
                $this->error = $this->output;

                return true;
            }
        };
        $pdo->expects($this->once())->method('prepare')
            ->with('BEGIN proj1_button_confirm(:p_gtin, :p_user_login, :p_error); END;')->willReturn($statement);
        DB::shouldReceive('getPdo')->once()->andReturn($pdo);
        DB::shouldReceive('connection')->andReturn($connection);
        DB::shouldReceive('table')->andReturnUsing(fn ($table) => $connection->table($table));
        $this->withSession(['gtinReportError' => 'Old result']);
        $response = $this->patch(route('report.confirm'), ['gtin' => '8858690010005', 'search' => '10BS']);
        $response->assertRedirect(route('report', ['search' => '10BS']));
        $this->assertSame([':p_gtin' => '8858690010005', ':p_user_login' => 'admin3'], $statement->values);
        $this->assertSame([':p_error', PDO::PARAM_STR | PDO::PARAM_INPUT_OUTPUT, 4000], $statement->binding);
        $this->assertTrue($statement->executed);
        $response->assertSessionMissing('error');
        if ($expected === null) {
            $response->assertSessionMissing('gtinReportError');
        } else {
            $response->assertSessionHas('gtinReportError', $expected);
        }
        // Exercise the real background request between Confirm and its report redirect.
        $this->getJson(route('export-to-sap.access'))->assertOk();
        $this->get(route('report', ['search' => '10BS']))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Report')->where('p_error', $expected)->where('search', '10BS'));
        $this->get(route('report'))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->where('p_error', null));
    }

    public function test_error_is_shared_with_report(): void
    {
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:']);
        DB::purge('sqlite');
        $this->actingAs(new User(['user_login' => 'admin3', 'role' => 'admin']));
        Route::middleware(['web', 'auth'])->get('/_gtin/report-error', fn () => Inertia::render('Report'));
        $this->app['session']->flash('error', 'TEST');
        $this->get('/_gtin/report-error')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->where('flash.error', 'TEST'));
    }
}
