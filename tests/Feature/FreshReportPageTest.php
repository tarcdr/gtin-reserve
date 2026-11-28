<?php

namespace Tests\Feature;

use App\Http\Middleware\FreshReportPage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class FreshReportPageTest extends TestCase
{
    public function test_report_entry_responses_cannot_be_reused_from_http_cache(): void
    {
        $response = (new FreshReportPage)->handle(Request::create('/dashboard'), fn () => response('fresh report'));
        $this->assertTrue($response->headers->hasCacheControlDirective('no-store'));
        $this->assertTrue($response->headers->hasCacheControlDirective('private'));
        $this->assertSame('no-cache', $response->headers->get('Pragma'));
        $this->assertSame('0', $response->headers->get('Expires'));
    }

    public function test_only_dashboard_and_overview_entries_use_the_fresh_page_middleware(): void
    {
        foreach (['dashboard', 'overview.products', 'overview.bs'] as $name) {
            $this->assertContains(FreshReportPage::class, Route::getRoutes()->getByName($name)->middleware());
        }
        foreach (['product.new', 'overview.products.export', 'overview.bs.export'] as $name) {
            $this->assertNotContains(FreshReportPage::class, Route::getRoutes()->getByName($name)->middleware());
        }
    }
}
