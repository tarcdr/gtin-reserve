<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GtinMattype extends Model
{
    protected $connection = 'oracle';
    protected $table = 'PROJ1_MATTYPE_V';

    public $incrementing = false;
    public $timestamps = false;
}
