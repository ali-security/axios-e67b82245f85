import { describe, it } from 'vitest';
import assert from 'assert';
import { runModuleInChildProcess } from '../../setup/runModuleInChildProcess.js';
import axios from '../../../index.js';

describe('runtime option consistency', function () {
  [
    'data:',
    'DATA:',
    'DaTa:',
    ' \tDATA:',
    'd\na\rt\ta:',
    'data://',
    'DATA://',
    'DaTa://',
    ' \tDATA://',
    'd\na\rt\ta://',
  ].forEach(function (scheme) {
    it.skipIf(typeof fetch !== 'function' || typeof Response !== 'function')(
      'checks the size of ' + JSON.stringify(scheme) + ' URLs before fetch',
      async function () {
        var calls = 0;
        var fetch = function () {
          calls++;
          return Promise.resolve(new Response('unexpected'));
        };
        await assert.rejects(
          axios.get(scheme + 'text/plain,' + 'a'.repeat(64), {
            adapter: 'fetch',
            maxContentLength: 16,
            env: { fetch: fetch },
          }),
          function (error) {
            return error.code === 'ERR_BAD_RESPONSE';
          }
        );
        assert.strictEqual(calls, 0);
      }
    );
  });

  it.skipIf(typeof fetch !== 'function')(
    'retains a permitted case-variant data response',
    async function () {
      var response = await axios.get('DATA:text/plain,ok', {
        adapter: 'fetch',
        maxContentLength: 2,
      });
      assert.strictEqual(response.data, 'ok');
    }
  );

  it('uses own absolute URL defaults', async function () {
    var client = axios.create({ baseURL: 'http://base.example.invalid/api/' });
    var adapter = function (config) {
      return Promise.resolve({
        data: client.getUri(config),
        status: 200,
        headers: {},
        config: config,
      });
    };
    Object.defineProperty(Object.prototype, 'allowAbsoluteUrls', {
      configurable: true,
      writable: true,
      value: false,
    });
    try {
      var response = await client.get('http://other.example.invalid/resource', {
        adapter: adapter,
      });
      assert.strictEqual(response.data, 'http://other.example.invalid/resource');
      var explicit = await client.get('http://other.example.invalid/resource', {
        adapter: adapter,
        allowAbsoluteUrls: false,
      });
      assert.strictEqual(
        explicit.data,
        'http://base.example.invalid/api/http://other.example.invalid/resource'
      );
    } finally {
      delete Object.prototype.allowAbsoluteUrls;
    }
  });

  it('ignores an inherited allowAbsoluteUrls on the default instance', async function () {
    var adapter = function (config) {
      return Promise.resolve({
        data: axios.getUri(config),
        status: 200,
        headers: {},
        config: config,
      });
    };
    Object.defineProperty(Object.prototype, 'allowAbsoluteUrls', {
      configurable: true,
      writable: true,
      value: false,
    });
    try {
      var response = await axios.get('http://other.example.invalid/resource', {
        baseURL: 'http://base.example.invalid/api/',
        adapter: adapter,
      });
      assert.strictEqual(response.data, 'http://other.example.invalid/resource');
    } finally {
      delete Object.prototype.allowAbsoluteUrls;
    }
  });

  [0.5, 1, 1.5].forEach(function (rate) {
    it('services a timer after the leading byte at a rate of ' + rate, function () {
      // This checks event-loop responsiveness before the first 500ms window
      // rolls over. Only the leading byte should be emitted before cleanup.
      var moduleURL = new URL('../../../lib/helpers/AxiosTransformStream.js', import.meta.url).href;
      var source =
        'import Transform from ' +
        JSON.stringify(moduleURL) +
        ';' +
        'var stream = new Transform({maxRate: ' +
        rate +
        '});' +
        'var bytes = 0; stream.on("data", function(chunk) {bytes += chunk.length;});' +
        'stream.end(Buffer.alloc(101));' +
        'setTimeout(function() { stream.destroy(); console.log(bytes); }, 30);';
      return runModuleInChildProcess(source).then(function (stdout) {
        assert.strictEqual(Number(stdout.trim()), 1);
      });
    });
  });
});
