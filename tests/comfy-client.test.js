'use strict';

/* Автотесты HTTP-моста ComfyUI (comfy-client.js) на локальном mock-сервере. */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { comfyRequest, ALLOWED_PATH_RE } = require('../comfy-client');

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

let server;
let base;
let lastPost = null;

test.before(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/system_stats') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ system: { comfyui_version: '0.3.99' } }));
      return;
    }
    if (url.pathname === '/prompt' && req.method === 'POST') {
      const chunks = [];
      req.on('data', chunk => chunks.push(chunk));
      req.on('end', () => {
        lastPost = {
          body: JSON.parse(Buffer.concat(chunks).toString('utf8')),
          contentType: req.headers['content-type'],
          contentLength: req.headers['content-length']
        };
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ prompt_id: 'p1', number: 1, node_errors: {} }));
      });
      return;
    }
    if (url.pathname === '/view') {
      res.writeHead(200, { 'content-type': 'image/png' });
      res.end(PNG);
      return;
    }
    if (url.pathname === '/history/bad-1') {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Prompt not found' }, number: 2, node_errors: {} }));
      return;
    }
    if (url.pathname === '/queue') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('plain ok');
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'nope' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => new Promise(resolve => server.close(resolve)));

test('GET JSON: /system_stats', async () => {
  const res = await comfyRequest(base, '/system_stats');
  assert.equal(res.json.system.comfyui_version, '0.3.99');
});

test('GET: завершающий слэш в адресе сервера не мешает', async () => {
  const res = await comfyRequest(base + '/', '/system_stats');
  assert.equal(res.json.system.comfyui_version, '0.3.99');
});

test('POST JSON: /prompt передаёт тело и заголовки', async () => {
  lastPost = null;
  const body = { prompt: { 1: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'm.safetensors' } } }, client_id: 'test-client' };
  const res = await comfyRequest(base, '/prompt', 'POST', body);
  assert.equal(res.json.prompt_id, 'p1');
  assert.deepEqual(lastPost.body, body);
  assert.equal(lastPost.contentType, 'application/json');
  assert.equal(Number(lastPost.contentLength), Buffer.byteLength(JSON.stringify(body), 'utf8'));
});

test('изображение /view возвращается как data URL', async () => {
  const res = await comfyRequest(base, '/view?filename=test.png&subfolder=&type=output');
  assert.equal(res.dataUrl, `data:image/png;base64,${PNG.toString('base64')}`);
});

test('текстовый ответ возвращается как text', async () => {
  const res = await comfyRequest(base, '/queue');
  assert.equal(res.text, 'plain ok');
});

test('ошибка 400 с JSON расшифровывается в понятное сообщение', async () => {
  await assert.rejects(
    () => comfyRequest(base, '/history/bad-1'),
    /ComfyUI ответил ошибкой 400: Prompt not found/
  );
});

test('некорректный адрес и неподдерживаемый протокол отклоняются', async () => {
  await assert.rejects(() => comfyRequest('не адрес', '/system_stats'), /Некорректный адрес сервера/);
  await assert.rejects(() => comfyRequest('ftp://127.0.0.1:1', '/system_stats'), /только адреса http/);
});

test('недоступный сервер даёт понятную ошибку', async () => {
  const tmp = http.createServer();
  await new Promise(resolve => tmp.listen(0, '127.0.0.1', resolve));
  const port = tmp.address().port;
  await new Promise(resolve => tmp.close(resolve));
  await assert.rejects(
    () => comfyRequest(`http://127.0.0.1:${port}`, '/system_stats'),
    /ComfyUI не запущен или недоступен/
  );
});

test('ALLOWED_PATH_RE пропускает только нужные пути ComfyUI', () => {
  const allowed = [
    '/system_stats', '/prompt', '/interrupt', '/queue', '/object_info/CheckpointLoaderSimple',
    '/history/3f0c5c1e-1234-4abc-9def-0123456789ab', '/view?filename=ComfyUI_00001_.png&subfolder=&type=output'
  ];
  const blocked = [
    '/admin', '//evil.example/prompt', '/view', '/history/', '/history/../../admin',
    '/system_stats/../../admin', '/prompt?x=1', '/object_info/OtherNode', '/view?filename=a.png&x=<script>'
  ];
  for (const p of allowed) assert.ok(ALLOWED_PATH_RE.test(p), `должен разрешаться: ${p}`);
  for (const p of blocked) assert.ok(!ALLOWED_PATH_RE.test(p), `должен блокироваться: ${p}`);
});
