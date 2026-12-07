<?php

namespace Tests\Feature;

use App\Services\ExistingComponentService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PDO;
use PDOStatement;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class RawDeleteProcedureErrorTest extends TestCase
{
    public static function procedures(): array
    {
        return [['PROJ1_2_DEL_COMP_BOM_SL1_M4ID'], ['PROJ1_2_DEL_COMP_BOM_SL1_M4']];
    }

    #[DataProvider('procedures')]
    public function test_output_error_is_returned_as_a_visible_validation_error(string $procedure): void
    {
        $statement = $this->createMock(PDOStatement::class);
        $statement->expects($this->once())->method('bindValue')->with(':P_STATUS_ROW', 'INS', PDO::PARAM_STR)->willReturn(true);
        $statement->expects($this->once())->method('bindParam')->willReturnCallback(function ($name, &$error, $type, $length) {
            $this->assertSame(':P_ERROR', $name);
            $this->assertSame(PDO::PARAM_STR | PDO::PARAM_INPUT_OUTPUT, $type);
            $this->assertSame(4000, $length);
            $error = 'DELETE-FAILED';
            return true;
        });
        $statement->expects($this->once())->method('execute')->willReturn(true);
        $pdo = $this->createMock(PDO::class);
        $pdo->expects($this->once())->method('prepare')->with('BEGIN '.$procedure.'(P_STATUS_ROW => :P_STATUS_ROW, P_ERROR => :P_ERROR); END;')->willReturn($statement);
        $connection = $this->createMock(\Illuminate\Database\Connection::class);
        $connection->method('getPdo')->willReturn($pdo);
        DB::shouldReceive('connection')->with('oracle')->once()->andReturn($connection);
        try {
            (new ExistingComponentService)->callProcedure($procedure, ['P_STATUS_ROW' => 'INS']);
            $this->fail('Nonempty P_ERROR must reject the operation');
        } catch (ValidationException $exception) {
            $this->assertStringContainsString('DELETE-FAILED', $exception->errors()['componentId'][0]);
        }
    }
}
