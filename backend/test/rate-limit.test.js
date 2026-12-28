const assert = require('node:assert/strict');
const { test } = require('node:test');
const express = require('express');
const http = require('node:http');

const counts = {};
function response(name, status = 200) {
  return (req, res) => {
    counts[name] = (counts[name] || 0) + 1;
    res.status(status).json({ ok: status === 200 });
  };
}
function stub(modulePath, exports) {
  const id = require.resolve(modulePath);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}

// Stub every DB-dependent controller and authorization middleware before
// loading the real routers. The application/DB modules and .env are never loaded.
stub('../controllers/authController', {
  register: response('register'),
  login: response('login', 401),
  logout: response('logout')
});
stub('../controllers/adminController', {
  listarUsuarios: response('list'),
  editarUsuario: response('edit'),
  eliminarUsuario: response('delete')
});
stub('../controllers/datosController', {
  verMisDatos: response('read'),
  actualizarMisDatos: response('update')
});
stub('../middlewares/authMiddleware', (req, res, next) => next());

const app = express();
app.use('/api/auth', require('../routes/auth.routes'));
app.use('/api/admin', require('../routes/admin.routes'));
app.use('/api/datos', require('../routes/datos.routes'));

function request(server, path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1', port: server.address().port, path, method
    }, (res) => {
      let body = '';
      res.on('data', (x) => body += x);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(body) }));
    });
    req.on('error', reject);
    req.end();
  });
}
async function limited(server, path, method) {
  const result = await request(server, path, method);
  assert.equal(result.status, 429);
  assert.ok(result.headers['retry-after']);
  assert.match(result.body.msg, /Demasiadas solicitudes/);
}
test('actual routes reject excess requests before DB-dependent controllers', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));

  await t.test('login failed attempts limited; registration and logout operate independently', async () => {
    for (let i = 0; i < 20; i++) assert.equal((await request(server, '/api/auth/login', 'POST')).status, 401);
    await limited(server, '/api/auth/login', 'POST');
    assert.equal(counts.login, 20);
    assert.equal((await request(server, '/api/auth/register', 'POST')).status, 200);
    assert.equal((await request(server, '/api/auth/logout', 'POST')).status, 200);
  });
  await t.test('all admin endpoints share a rate limit', async () => {
    assert.equal((await request(server, '/api/admin/usuarios')).status, 200);
    assert.equal((await request(server, '/api/admin/usuarios/1', 'PUT')).status, 200);
    assert.equal((await request(server, '/api/admin/usuarios/1', 'DELETE')).status, 200);
    for (let i = 0; i < 117; i++) assert.equal((await request(server, '/api/admin/usuarios')).status, 200);
    await limited(server, '/api/admin/usuarios');
    await limited(server, '/api/admin/usuarios/1', 'PUT');
    await limited(server, '/api/admin/usuarios/1', 'DELETE');
    assert.equal(counts.list, 118);
    assert.equal(counts.edit, 1);
    assert.equal(counts.delete, 1);
  });
  await t.test('profile routes share a separate rate limit', async () => {
    assert.equal((await request(server, '/api/datos/', 'PUT')).status, 200);
    for (let i = 0; i < 119; i++) assert.equal((await request(server, '/api/datos/')).status, 200);
    await limited(server, '/api/datos/');
    await limited(server, '/api/datos/', 'PUT');
    assert.equal(counts.read, 119);
    assert.equal(counts.update, 1);
  });
});
