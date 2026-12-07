<?php

namespace App\Http\Controllers;

use App\Http\Requests\PackMaterialCreateRequest;
use App\Http\Requests\PackMaterialDeleteRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Illuminate\Support\Facades\DB;
use App\Services\ExistingComponentService;
use Inertia\Response;

class FgBomController extends PackMaterialController
{
  public function new(Request $request): Response
  {
    $request->merge(['ownerLevel' => 'fg']);

    return parent::new($request);
  }

  public function save(PackMaterialCreateRequest $request): RedirectResponse
  {
    $componentId = $request->componentId ?: sprintf(
      '56%s%s',
      $request->productCat ?: '00',
      $request->productSubCat ?: '00'
    );

    $this->saveFgComponentBom(array_merge($request->all(), [
      'ownerLevel' => 'fg',
      'componentId' => $componentId,
    ]), $request->user()?->user_login, $request->user()?->role);

    return Redirect::route($request->get('backRoute', 'product.view'), [
      'materialId' => $request->get('backMaterialId')
        ?: $request->get('referentMaterialId')
        ?: $request->get('materialId')
        ?: $request->get('fgMaterialId'),
    ]);
  }

  public function delete(PackMaterialDeleteRequest $request): RedirectResponse
  {
    $debug = DB::connection('oracle')->transaction(function () use ($request) {
      $service = app(ExistingComponentService::class);
      $context = $service->context('fg', [
        'fgMaterialId' => trim((string) ($request->fgMaterialId ?: $request->referentMaterialId ?: $request->backMaterialId ?: $request->materialId)),
        'fgBomId' => trim((string) ($request->fgBomId ?: $request->bomId)),
      ], true);
      $service->requireWritable($context);

      return $this->deleteFgComponentBom(array_merge($request->validated(), $context, [
        'ownerLevel' => 'fg',
      ]), $request->user()?->user_login, $request->user()?->role);
    });

    return Redirect::route($request->get('backRoute', 'product.view'), [
      'materialId' => $request->get('backMaterialId')
        ?: $request->get('referentMaterialId')
        ?: $request->get('materialId')
        ?: $request->get('fgMaterialId'),
    ])->with('message', 'Delete procedure executed.')
      ->with('deleteDebug', $debug);
  }
}
