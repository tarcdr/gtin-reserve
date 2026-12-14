<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GtinMaterial extends Model
{
    protected $connection = 'oracle';
    protected $table = 'PROJ1_MATERIAL_ID_V';

    public $incrementing = false;
    public $timestamps = false;
}
