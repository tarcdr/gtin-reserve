<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;
use Tightenco\Ziggy\Ziggy;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): string|null
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'features' => fn () => ['exportToSapTabEnabled' => !$request->user() || app(\App\Services\AppSettingsService::class)->exportTabEnabled()],
            'overviewFlow' => fn () => $request->attributes->get('overviewFlow'),
            'auth' => [
                'user' => $request->user(),
                'buttonPermissions' => fn () => app(\App\Services\ButtonPermissionService::class)->forUser($request->user()),
                'canManageExportTab' => $request->user()?->isAdmin() ?? false,
            ],
            'flash' => [
                'exportAccessNotice' => fn () => $request->session()->get('exportAccessNotice'),
                'message' => fn () => $request->session()->get('message'),
                'error' => fn () => $request->session()->get('error'),
                'deleteDebug' => fn () => $request->session()->get('deleteDebug'),
                'completeResponse' => fn () => $request->session()->get('completeResponse'),
            ],
            'ziggy' => fn () => [
                ...(new Ziggy)->toArray(),
                'location' => $request->url(),
            ],
        ];
    }
}
