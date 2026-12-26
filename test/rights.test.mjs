import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRights, buildCatalog } from '../scripts/rights.mjs';

const permissions = [
  { code: 'tasks.view', title: 'Видеть задачи', scopes: ['own', 'org'] },
];
const roles = [{ code: 'worker', grants: [{ permission: 'tasks.view', scope: 'own' }] }];
const spec = (op) => ({ info: { version: '0.0.1' }, paths: { '/x': { get: op } } });

test('запрос с известным правом проходит', () => {
  const errors = checkRights(spec({ operationId: 'x', 'x-permission': 'tasks.view' }), permissions, roles);
  assert.deepEqual(errors, []);
});

test('запрос без права и без пометки «открыт» — ошибка', () => {
  const errors = checkRights(spec({ operationId: 'x' }), permissions, roles);
  assert.match(errors.join(), /нет x-permission/);
});

test('неизвестное право — ошибка', () => {
  const errors = checkRights(spec({ operationId: 'x', 'x-permission': 'nope.view' }), permissions, roles);
  assert.match(errors.join(), /nope\.view/);
});

test('открытый запрос обязан иметь security: []', () => {
  const errors = checkRights(spec({ operationId: 'x', 'x-public': true }), permissions, roles);
  assert.match(errors.join(), /security/);
});

test('роль с недопустимым охватом — ошибка', () => {
  const bad = [{ code: 'r', grants: [{ permission: 'tasks.view', scope: 'service' }] }];
  const errors = checkRights(spec({ operationId: 'x', 'x-permission': 'tasks.view' }), permissions, bad);
  assert.match(errors.join(), /нет охвата service/);
});

test('поимённо не дать управление ролями', () => {
  const op = spec({ operationId: 'x', 'x-permission': 'tasks.view' });
  const known = [...permissions, { code: 'people.appoint', title: 'Роли', scopes: ['org'] }];
  const errors = checkRights(op, known, roles, [{ code: 'hr', scopes: ['org'], grants: ['people.appoint'] }]);
  assert.match(errors.join(), /поимённо не даётся/);
});

test('замещение с правом без охвата «служба» — ошибка', () => {
  const op = spec({ operationId: 'x', 'x-permission': 'tasks.view' });
  const errors = checkRights(op, permissions, roles, [{ code: 'deputy', scopes: ['service'], grants: ['tasks.view'] }]);
  assert.match(errors.join(), /полномочие deputy/);
});

test('справочник содержит запросы с правами', () => {
  const c = buildCatalog(spec({ operationId: 'x', 'x-permission': 'tasks.view' }), permissions, roles);
  assert.equal(c.operations[0].permission, 'tasks.view');
  assert.equal(c.contract, '0.0.1');
});
