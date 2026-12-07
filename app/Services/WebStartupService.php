<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use PDO;

class WebStartupService
{
    public function start(User $user): ?string
    {
        $statement = DB::connection('oracle')->getPdo()->prepare(
            'BEGIN PROJ1_2_START_WEB(P_USER => :P_USER, P_USER_ROLE => :P_USER_ROLE, P_ERROR => :P_ERROR); END;'
        );
        $statement->bindValue(':P_USER', $user->user_login, PDO::PARAM_STR);
        $statement->bindValue(':P_USER_ROLE', $user->role, PDO::PARAM_STR);
        $error = null;
        $statement->bindParam(':P_ERROR', $error, PDO::PARAM_STR | PDO::PARAM_INPUT_OUTPUT, 4000);
        $statement->execute();

        return trim((string) $error) !== '' ? (string) $error : null;
    }
}
