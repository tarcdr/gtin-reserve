<?php

namespace App\Http\Middleware;

use App\Services\ButtonPermissionService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureButtonPermission
{
    public function handle(Request $request, Closure $next): Response
    {
        $codes = $this->codes($request);
        $materialLookup = in_array($request->route()?->getName(), [
            'business-supply.create-material-id.options',
            'business-supply.create-material-id.detail',
        ], true);
        if ($codes !== [] || $materialLookup) {
            $permissions = app(ButtonPermissionService::class)->forUser($request->user());
            // View and Delete also load these lists without using the Next button.
            if ($materialLookup) {
                abort_unless(collect(['BS015', 'BS016', 'BS017'])->contains(fn ($code) => $permissions[$code] ?? false),
                    403, 'Your role cannot use this action.');
            }
            foreach ($codes as $code) {
                abort_unless($permissions[$code] ?? false, 403, 'Your role cannot use this action.');
            }
        }

        return $next($request);
    }

    /** Route-owned codes prevent clients from choosing an unrelated permission. */
    private function codes(Request $request): array
    {
        $route = $request->route()?->getName();
        $mode = $request->input('actionMode', 'create');
        $static = [
            'product.create' => ['B001'], 'product.update' => ['B001', 'B009'],
            'product.edit' => ['B009'], 'product.delete' => ['B010'], 'product.complete' => ['B011'],
            'business-supply.generate' => ['BS001'], 'business-supply.save' => ['BS002'],
            'business-supply.edit' => ['BS007'], 'business-supply.existing.update' => ['BS007'],
            'business-supply.existing.delete' => ['BS006'], 'business-supply.existing.complete' => ['BS008'],
            'business-supply.create-component' => ['BS009'],
            'packmaterial.fg-bom.delete' => ['B015'],
            'packmaterial.semi-fg-lv2-bom.delete' => ['B017'],
            'packmaterial.semi-fg-lv1-bom.delete' => ['B021'],
            'packmaterial.semi-fg-lv1-bom.component.delete' => ['B027'],
            'packmaterial.semi-fg-lv1-bom.component.detail-delete.form' => ['B038'],
            'packmaterial.semi-fg-lv1-bom.component.detail-delete' => ['B038'],
            'material-levels.semi-fg-lv1.create-component' => ['B025'],
            'material-levels.semi-fg-lv2.create-component' => ['B005'],
            'material-levels.semi-fg-lv2.generate' => ['B005'],
            'material-levels.semi-fg-lv1.complete' => ['B030'],
            'raw-child.delete' => ['B036'],
        ];
        if (isset($static[$route])) {
            return $static[$route];
        }

        if (str_starts_with((string) $route, 'existing-components.')) {
            $scope = $request->route('scope');
            $mapping = [
                'fg' => ['B002', 'B012', 'B013'],
                'level2' => ['B004', 'B016', 'B016'],
                'level1' => ['B006', 'B019', 'B019'],
                'semi1' => ['B022', 'B023', 'B024'],
                'raw4' => ['B031', 'B032', 'B033'],
            ][$scope] ?? null;
            if (! $mapping) {
                return [];
            }
            $index = match ($route) {
                'existing-components.delete' => 2,
                'existing-components.index' => $request->input('mode', 'create') === 'delete' ? 2 : ($request->input('mode', 'create') === 'view' ? 1 : 0),
                // The raw4 options endpoint also supplies the embedded existing/new lists.
                'existing-components.options' => $scope === 'raw4' ? null : 0,
                default => 0,
            };

            return $index === null ? [] : [$mapping[$index]];
        }

        return match ($route) {
            'packmaterial.fg-bom.new' => [$mode === 'delete' ? 'B015' : ($mode === 'create' ? 'B003' : 'B014')],
            'packmaterial.fg-bom.save' => [$mode === 'edit' ? 'B014' : 'B003'],
            'packmaterial.semi-fg-lv1-bom.new' => [match ($mode) {
                'view' => 'B026', 'edit' => 'B039', 'delete' => 'B027', default => 'B025',
            }],
            'packmaterial.semi-fg-lv1-bom.save' => [$mode === 'edit' ? 'B039' : 'B025'],
            'material-levels.semi-fg-lv1.new' => [match ($request->input('mode', $request->input('levelMaterialId') ? 'view' : 'create')) {
                'create' => 'B007', 'edit' => 'B029', default => 'B020',
            }],
            'material-levels.semi-fg-lv1.save' => [$request->input('mode', 'create') === 'create' ? 'B007' : 'B029'],
            'material-levels.semi-fg-lv2.new' => [$request->input('mode', $request->input('levelMaterialId') ? 'view' : 'create') === 'create' ? 'B005' : 'B018'],
            'material-levels.semi-fg-lv2.save' => ['B005'],
            'business-supply.edit-component' => [match ($mode) {
                'view' => 'BS009', 'delete' => 'BS011', default => 'BS010',
            }],
            'business-supply.create-component.save', 'business-supply.edit-component.save' => match ($mode) {
                'delete' => ['BS011'], 'edit' => ['BS010', 'BS012'], default => ['BS009', 'BS012'],
            },
            'business-supply.create-material-id' => [$mode === 'delete' ? 'BS016' : ($mode === 'view' ? 'BS015' : 'BS014')],
            'business-supply.create-material-id.save' => [$mode === 'delete' ? 'BS016' : 'BS020'],
            'raw-child.form' => [$mode === 'delete' ? 'B036' : ($mode === 'create' ? 'B034' : 'B035')],
            'raw-child.save' => ['B034'],
            // Legacy Business Supply component routes remain guarded too.
            'packmaterial.new', 'packmaterial.new.submit' => [$mode === 'delete' ? 'BS011' : ($mode === 'edit' ? 'BS010' : 'BS009')],
            'packmaterial.create', 'packmaterial.update' => ['BS012'],
            default => [],
        };
    }
}
