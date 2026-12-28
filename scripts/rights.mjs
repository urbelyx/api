// Проверка прав в договоре: у каждого запроса есть право или пометка «открыт»,
// права существуют в справочнике, роли ссылаются только на известные права и охваты.
const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options'];

export function listOperations(spec) {
  const ops = [];
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const method of METHODS) {
      if (item[method]) ops.push({ path, method, op: item[method] });
    }
  }
  return ops;
}

function checkOperation({ path, method, op }, known) {
  const where = `${method.toUpperCase()} ${path}`;
  const errors = [];
  const isPublic = op['x-public'] === true;
  const permission = op['x-permission'];
  if (!op.operationId) errors.push(`${where}: нет operationId`);
  if (isPublic && permission) errors.push(`${where}: открыт и одновременно требует право`);
  if (!isPublic && !permission) errors.push(`${where}: нет x-permission и нет x-public`);
  if (permission && !known.has(permission)) {
    errors.push(`${where}: право ${permission} нет в rights/permissions.yaml`);
  }
  if (isPublic && !(Array.isArray(op.security) && op.security.length === 0)) {
    errors.push(`${where}: открытый запрос должен иметь security: []`);
  }
  return errors;
}

function checkPermissions(permissions) {
  const errors = [];
  const seen = new Set();
  for (const p of permissions) {
    if (!/^[a-z]+\.[a-z]+$/.test(p.code ?? '')) errors.push(`право ${p.code}: код вида раздел.действие`);
    if (seen.has(p.code)) errors.push(`право ${p.code}: повтор`);
    seen.add(p.code);
    if (!p.title) errors.push(`право ${p.code}: нет названия`);
    if (!Array.isArray(p.scopes) || p.scopes.length === 0) errors.push(`право ${p.code}: нет охватов`);
  }
  return errors;
}

function checkRoles(roles, byCode) {
  const errors = [];
  const seen = new Set();
  for (const r of roles) {
    if (seen.has(r.code)) errors.push(`роль ${r.code}: повтор`);
    seen.add(r.code);
    for (const g of r.grants ?? []) {
      const p = byCode.get(g.permission);
      if (!p) errors.push(`роль ${r.code}: неизвестное право ${g.permission}`);
      else if (!p.scopes.includes(g.scope)) {
        errors.push(`роль ${r.code}: у права ${g.permission} нет охвата ${g.scope}`);
      }
    }
  }
  return errors;
}

/** Права, которые нельзя раздавать поимённо: иначе полномочие открывает дорогу к чужим ролям и настройкам. */
const NOT_DELEGATED = /^(people\.(manage|appoint|privileged)|standins\.manage|settings\.manage)$/;

/** Именное полномочие: права существуют, допускают его охваты и не дают управлять ролями. */
function checkStandIns(standIns, byCode) {
  const errors = [];
  for (const s of standIns) {
    if (!s.scopes?.length || s.scopes.some((x) => !['service', 'org'].includes(x))) errors.push(`полномочие ${s.code}: охваты service или org`);
    for (const code of s.grants ?? []) {
      if (NOT_DELEGATED.test(code)) errors.push(`полномочие ${s.code}: право ${code} поимённо не даётся`);
      for (const scope of s.scopes ?? []) {
        if (!byCode.get(code)?.scopes.includes(scope)) errors.push(`полномочие ${s.code}: права ${code} с охватом ${scope} нет`);
      }
    }
  }
  return errors;
}

export function checkRights(spec, permissions, roles, standIns = []) {
  const byCode = new Map(permissions.map((p) => [p.code, p]));
  const known = new Set(byCode.keys());
  const opErrors = listOperations(spec).flatMap((o) => checkOperation(o, known));
  return [...checkPermissions(permissions), ...checkRoles(roles, byCode), ...checkStandIns(standIns, byCode), ...opErrors];
}

export function buildCatalog(spec, permissions, roles, standIns = []) {
  const operations = listOperations(spec).map(({ path, method, op }) => ({
    operationId: op.operationId,
    method: method.toUpperCase(),
    path,
    permission: op['x-permission'] ?? null,
    public: op['x-public'] === true,
  }));
  return { contract: spec.info.version, permissions, roles, standIns, operations };
}
