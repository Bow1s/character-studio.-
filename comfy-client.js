'use strict';

/*
 * Минимальный HTTP-клиент ComfyUI для main-процесса Electron.
 * Вынесен в отдельный модуль без зависимостей от Electron, чтобы его можно было тестировать в Node.
 * Запросы выполняются из main-процесса, поэтому renderer не упирается в CORS при обращении к localhost.
 */

const http = require('node:http');
const https = require('node:https');

const ALLOWED_PATH_RE = /^\/(?:system_stats|prompt|interrupt|queue|object_info\/CheckpointLoaderSimple|history\/[\w-]+|view\?[\w%.~+=&-]+)$/;

function comfyRequest(base, reqPath, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const baseClean = String(base || 'http://127.0.0.1:8188').trim().replace(/\/+$/, '');
    let target;
    try {
      target = new URL(baseClean + reqPath);
    } catch (error) {
      reject(new Error('Некорректный адрес сервера или путь запроса'));
      return;
    }
    if (target.protocol !== 'http:' && target.protocol !== 'https:') {
      reject(new Error('Поддерживаются только адреса http:// и https://'));
      return;
    }
    const lib = target.protocol === 'https:' ? https : http;
    const payload = body === null || body === undefined ? null : Buffer.from(JSON.stringify(body), 'utf8');
    const req = lib.request({
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || undefined,
      path: target.pathname + target.search,
      method: payload ? (method || 'POST') : (method || 'GET'),
      headers: payload ? { 'Content-Type': 'application/json', 'Content-Length': payload.length } : {}
    }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const ct = String(res.headers['content-type'] || '');
        if (res.statusCode >= 400) {
          let detail = buf.toString('utf8').slice(0, 400);
          try {
            const parsed = JSON.parse(detail);
            if (parsed && parsed.error) {
              detail = typeof parsed.error === 'string'
                ? parsed.error
                : parsed.error.message || JSON.stringify(parsed.error);
            }
          } catch (error) { /* not json */ }
          reject(new Error(`ComfyUI ответил ошибкой ${res.statusCode}: ${detail}`));
          return;
        }
        if (ct.includes('application/json')) {
          try {
            resolve({ json: JSON.parse(buf.toString('utf8')) });
            return;
          } catch (error) { /* fall through to text */ }
        }
        if (ct.startsWith('image/')) {
          resolve({ dataUrl: `data:${ct.split(';')[0]};base64,${buf.toString('base64')}` });
          return;
        }
        resolve({ text: buf.toString('utf8') });
      });
    });
    req.setTimeout(30000, () => {
      req.destroy(new Error('Тайм-аут соединения с ComfyUI'));
    });
    req.on('error', error => {
      if (error && error.code === 'ECONNREFUSED') {
        reject(new Error('ComfyUI не запущен или недоступен по этому адресу'));
      } else {
        reject(new Error(error && error.message ? error.message : String(error)));
      }
    });
    if (payload) req.write(payload);
    req.end();
  });
}

module.exports = { comfyRequest, ALLOWED_PATH_RE };
