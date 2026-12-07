<?php

namespace Tests\Feature;

use App\Http\Controllers\DashboardController;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use PDO;
use PDOStatement;
use Tests\TestCase;

class DashboardStartupTest extends TestCase
{
    public function test_each_dashboard_entry_calls_start_before_queries_and_exposes_output_error(): void
    {
        config(['database.default' => 'oracle', 'database.connections.oracle' => [
            'driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '',
        ]]);
        DB::purge('oracle');
        $statement = new class extends PDOStatement {
            public array $values = [];
            public int $executions = 0;
            private mixed $error;
            public function __construct() {}
            public function bindValue(string|int $param, mixed $value, int $type = PDO::PARAM_STR): bool
            {
                $this->values[$param] = $value;
                return true;
            }
            public function bindParam(string|int $param, mixed &$var, int $type = PDO::PARAM_STR, int $maxLength = 0, mixed $driverOptions = null): bool
            {
                $this->error = &$var;
                return $param === ':P_ERROR' && $maxLength === 4000;
            }
            public function execute(?array $params = null): bool
            {
                $this->error = $this->executions++ === 0 ? 'START-FAILED' : null;
                return true;
            }
        };
        $pdo = new class($statement) extends PDO {
            public function __construct(private PDOStatement $startup) { parent::__construct('sqlite::memory:'); }
            public function prepare(string $query, array $options = []): PDOStatement|false
            {
                if ($query === 'BEGIN PROJ1_2_START_WEB(P_USER => :P_USER, P_USER_ROLE => :P_USER_ROLE, P_ERROR => :P_ERROR); END;') return $this->startup;
                if (!$this->startup->executions) throw new \RuntimeException('Dashboard query ran before startup');
                return parent::prepare($query, $options);
            }
        };
        DB::connection('oracle')->setPdo($pdo);
        $pdo->exec('CREATE TABLE proj1_dash (message TEXT); CREATE TABLE proj1_2_dash (message TEXT);');
        $request = Request::create('/dashboard', 'GET', ['P_USER' => 'forged', 'P_USER_ROLE' => 'forged']);
        $request->setUserResolver(fn () => new User(['user_login' => 'admin3', 'role' => 'admin']));
        foreach (['START-FAILED', null] as $expected) {
            $response = (new DashboardController)->view($request)->toResponse($request);
            $this->assertSame($expected, $response->getOriginalContent()->getData()['page']['props']['startupError']);
        }
        $this->assertSame(2, $statement->executions);
        $this->assertSame([':P_USER' => 'admin3', ':P_USER_ROLE' => 'admin'], $statement->values);
    }
}
