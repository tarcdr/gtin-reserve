import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installFreshPageNavigation } from '../../resources/js/Utils/freshPageNavigation.js';

function fixture(pathname) {
    const events = new EventTarget();
    const browser = { reloads: 0, location: { pathname, reload: () => browser.reloads++ },
        addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) };
    const cleanup = installFreshPageNavigation(browser);
    return { browser, cleanup, emit(type, persisted = false) { const event = new Event(type); event.persisted = persisted; events.dispatchEvent(event); } };
}

test('Dashboard and both Overview pages request fresh data once on history entry or BFCache restore', () => {
    for (const path of ['/dashboard', '/overview/products', '/overview/bs/']) {
        for (const type of ['popstate', 'pageshow']) {
            const { browser, cleanup, emit } = fixture(path);
            emit(type, true);
            assert.equal(browser.reloads, 1);
            // A BFCache/history event pair for the same entry must not double-refresh.
            emit('pageshow', true); emit('popstate');
            assert.equal(browser.reloads, 1);
            cleanup();
        }
    }
});

test('initial page loads, other pages and removed listeners do not trigger an extra request', () => {
    const { browser, cleanup, emit } = fixture('/dashboard');
    emit('pageshow');
    assert.equal(browser.reloads, 0);
    browser.location.pathname = '/product/new';
    emit('popstate'); emit('pageshow', true);
    assert.equal(browser.reloads, 0);
    cleanup(); browser.location.pathname = '/dashboard';
    emit('popstate'); emit('pageshow', true);
    assert.equal(browser.reloads, 0);
});
