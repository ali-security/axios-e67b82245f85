import { describe, it } from 'vitest';
import assert from 'assert';
import axios from '../../../index.js';
import estimate from '../../../lib/helpers/estimateDataURLDecodedBytes.js';
import fromDataURI from '../../../lib/helpers/fromDataURI.js';

function TestBlob(parts) {
  this.size = parts.reduce(function (total, part) {
    return total + part.length;
  }, 0);
}

describe('data URL metadata', function () {
  ['text/plain;base64', 'text/plain;charset=utf-8;base64'].forEach(function (metadata) {
    ['TQ=='].forEach(function (body) {
      it('matches the decoder for ' + metadata + ' with ' + body, function () {
        var uri = 'data:' + metadata + ',' + body;
        assert.strictEqual(fromDataURI(uri, false).toString(), 'M');
        assert.strictEqual(estimate(uri), 1);
      });
    });

    ['text', 'arraybuffer', 'stream', 'blob'].forEach(function (responseType) {
      it('allows an exact byte limit for ' + metadata + ' as ' + responseType, async function () {
        var uri = 'data:' + metadata + ',TQ==';
        var response = await axios.get(uri, {
          adapter: 'http',
          maxContentLength: 1,
          responseType: responseType,
          env: { Blob: TestBlob },
        });
        if (responseType === 'stream') {
          var chunks = [];
          for await (var chunk of response.data) chunks.push(chunk);
          assert.strictEqual(Buffer.concat(chunks).toString(), 'M');
        } else if (responseType === 'blob') {
          assert.strictEqual(response.data.size, 1);
        } else {
          assert.strictEqual(response.data.toString(), 'M');
        }
        await assert.rejects(
          axios.get(uri, {
            adapter: 'http',
            maxContentLength: 0,
            responseType: responseType,
            env: { Blob: TestBlob },
          }),
          function (error) {
            return error.code === 'ERR_BAD_RESPONSE';
          }
        );
      });
    });
  });

  ['text/plain;base64=x', 'text/plain;base64note=x', 'text/plain;BASE64=x'].forEach(
    function (metadata) {
      it('retains text accounting for ' + metadata, function () {
        var uri = 'data:' + metadata + ',TQ==';
        assert.strictEqual(fromDataURI(uri, false).toString(), 'TQ==');
        assert.strictEqual(estimate(uri), 4);
      });
    }
  );

  it('rejects an underestimated text payload after decoding', async function () {
    // An estimate that treats ';BASE64=x' as a base64 marker would allow
    // 120000 decoded bytes under a 100000 byte cap.
    var uri = 'data:x/y;BASE64=x,' + 'A'.repeat(120000);
    await assert.rejects(
      axios.get(uri, { adapter: 'http', maxContentLength: 100000, responseType: 'arraybuffer' }),
      function (error) {
        return error.code === 'ERR_BAD_RESPONSE';
      }
    );
  });
});
