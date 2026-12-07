import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canChangeComponent } from '../../resources/js/Utils/canChangeComponent.js';

test('ADMIN can change another creator only while the row is INS', () => {
    const user = { user_login: 'admin3', role: 'ADMIN' };
    assert.equal(canChangeComponent({ status: 'INS', userCreate: 'someone' }, user), true);
    for (const status of ['COM', 'ETS', '', null]) {
        assert.equal(canChangeComponent({ status, userCreate: 'someone' }, user), false);
    }
});

test('other roles still require the same creator and tolerate Oracle padding', () => {
    const user = { user_login: 'tester', role: 'npd' };
    assert.equal(canChangeComponent({ status: 'INS ', userCreate: 'tester ' }, user), true);
    assert.equal(canChangeComponent({ status: 'INS', userCreate: 'other' }, user), false);
    assert.equal(canChangeComponent({ status: 'COM', userCreate: 'tester' }, user), false);
});
