<?php

namespace App\Http\Controllers;

use App\Http\Requests\PackMaterialCreateRequest;
use App\Http\Requests\PackMaterialDeleteRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redirect;
use Inertia\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use App\Services\ExistingComponentService;

class SemiFgLv2BomController extends PackMaterialController
{
  public function new(Request $request): Response
  {
    $request->merge(['ownerLevel' => 'semiFgLv2']);

    return parent::new($request);
  }

  public function save(PackMaterialCreateRequest $request): RedirectResponse
  {
    $componentId = $request->componentId ?: sprintf(
      '56%s%s',
      $request->productCat ?: '00',
      $request->productSubCat ?: '00'
    );

    $components = $this->upsertComponent($request->get('components', []), [
      'code' => $componentId,
      'label' => $request->searchDesc ?: $request->fullDescEn ?: $componentId,
      'status' => 'INS',
      'searchDesc' => $request->searchDesc,
      'fullDescEn' => $request->fullDescEn,
      'fullDescTh' => $request->fullDescTh,
      'uom' => $request->uom,
      'productCat' => $request->productCat,
      'productSubCat' => $request->productSubCat,
    ]);

    $this->saveSemiFgLv2ComponentBom(array_merge($request->all(), [
      'ownerLevel' => 'semiFgLv2',
      'componentId' => $componentId,
    ]), $request->user()?->user_login, $request->user()?->role);

    $backRoute = $request->get('backRoute', 'material-levels.semi-fg-lv2.new');
    $backMaterialId = $request->get('backMaterialId') ?: $request->get('levelMaterialId') ?: $request->get('materialId');

    if ($backRoute === 'product.view') {
      return Redirect::route($backRoute, [
        'materialId' => $request->get('backMaterialId')
          ?: $request->get('referentMaterialId')
          ?: $request->get('fgMaterialId'),
      ]);
    }

    if ($backRoute === 'material-levels.semi-fg-lv2.new') {
      return Redirect::route($backRoute, [
        'mode' => 'view',
        'levelMaterialId' => $backMaterialId,
      ]);
    }

    return Redirect::route($backRoute, [
      'mode' => 'view',
      'levelMaterialId' => $backMaterialId,
      'fgDetail' => $request->get('fgDetail', []),
      'ownerDetail' => $request->get('ownerDetail', []),
      'components' => $components,
    ]);
  }

  public function delete(PackMaterialDeleteRequest $request): RedirectResponse
  {
    $debug = $this->deleteSemiFgLv2(array_merge($request->validated(), [
      'ownerLevel' => 'semiFgLv2',
    ]), $request->user()?->user_login, $request->user()?->role);

    $backRoute = $request->get('backRoute', 'product.view');
    $backMaterialId = $request->get('backMaterialId') ?: $request->get('levelMaterialId') ?: $request->get('materialId');

    if ($backRoute === 'product.view') {
      return Redirect::route($backRoute, [
        'materialId' => $request->get('backMaterialId')
          ?: $request->get('referentMaterialId')
          ?: $request->get('fgMaterialId'),
      ])->with('message', 'Delete procedure executed.')
        ->with('deleteDebug', $debug);
    }

    if ($backRoute === 'material-levels.semi-fg-lv2.new') {
      return Redirect::route($backRoute, [
        'mode' => 'view',
        'levelMaterialId' => $backMaterialId,
      ])->with('message', 'Delete procedure executed.')
        ->with('deleteDebug', $debug);
    }

    return Redirect::route($backRoute, [
      'mode' => 'view',
      'levelMaterialId' => $backMaterialId,
      'fgDetail' => $request->get('fgDetail', []),
      'ownerDetail' => $request->get('ownerDetail', []),
      'components' => $request->get('components', []),
    ])->with('message', 'Delete procedure executed.')
      ->with('deleteDebug', $debug);
  }

  public function deleteComponent(PackMaterialDeleteRequest $request): RedirectResponse
  {
    $request->validate(['componentId' => ['required', 'string']]);
    [$context, $debug] = DB::connection('oracle')->transaction(function () use ($request) {
      $service = app(ExistingComponentService::class);
      $context = $service->context('semi2', [
        'fgMaterialId' => trim((string) ($request->fgMaterialId ?: $request->referentMaterialId)),
        'fgBomId' => trim((string) $request->fgBomId),
        'semiFgLv2BomId' => trim((string) ($request->semiFgLvBomId ?: $request->semiFgLv2BomId ?: $request->bomId)),
      ], true);
      $service->requireWritable($context);
      $rows = fn () => DB::connection('oracle')->table('PROJ1_2_DML_SEMI_L2_COMP_M5')
        ->whereRaw('TRIM(FG_BOM_ID) = ?', [$context['fgBomId']])
        ->whereRaw('TRIM(SEMI_FG_LV2_BOM_ID) = ?', [$context['semiFgLv2BomId']])
        ->whereRaw('TRIM(MATERIAL_ID_M5) = ?', [trim((string) $request->componentId)]);
      $matches = $rows()->lockForUpdate()->get();
      if ($matches->isEmpty()) {
        \Illuminate\Support\Facades\Log::notice('packmaterial.component-delete.already-absent', $context + ['componentId' => trim((string) $request->componentId)]);
        return [$context, null];
      }
      if ($matches->count() !== 1) throw ValidationException::withMessages(['delete' => 'พบ Component ซ้ำใน BOM กรุณาตรวจสอบข้อมูล']);
      $row = array_change_key_case((array) $matches->first(), CASE_UPPER);
      abort_unless(ExistingComponentService::canChangeRow($row, $request->user()->user_login, $request->user()->role), 403);
      $debug = $this->deleteSemiFgLv2ComponentBom(array_merge($request->validated(), $context, [
        'ownerLevel' => 'semiFgLv2', 'semiFgLvBomId' => $context['semiFgLv2BomId'],
      ]), $request->user()->user_login, $request->user()->role);
      $remaining = $rows()->first();
      if ($remaining) {
        $remaining = array_change_key_case((array) $remaining, CASE_UPPER);
        $debug['postDelete'] = ['rowStillExists' => true, 'componentId' => $remaining['MATERIAL_ID_M5'], 'statusRow' => $remaining['STATUS_ROW'] ?? null];
        $request->session()->flash('deleteDebug', $debug);
        \Illuminate\Support\Facades\Log::warning('packmaterial.component-delete.row-remains', $debug);
        throw ValidationException::withMessages(['delete' => 'หลังเรียก Procedure ยังพบ Component นี้ กรุณาตรวจสอบผลลัพธ์และเงื่อนไขในฐานข้อมูล']);
      }
      return [$context, $debug];
    });
    return Redirect::route('material-levels.semi-fg-lv2.new', [
      'mode' => 'view', 'levelMaterialId' => $context['levelMaterialId'],
      'fgMaterialId' => $context['fgMaterialId'], 'referentMaterialId' => $context['fgMaterialId'],
      'fgBomId' => $context['fgBomId'], 'levelBomId' => $context['semiFgLv2BomId'],
    ])->with('message', $debug === null ? 'ไม่พบ Component นี้ใน BOM แล้ว กรุณาตรวจสอบรายการล่าสุด' : 'Deleted component.')->with('deleteDebug', $debug);
  }
}
