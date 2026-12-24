import { describe, it } from 'vitest';
import assert from 'assert';
import { runModuleInChildProcess } from '../../setup/runModuleInChildProcess.js';

describe('runtime option consistency', function () {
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
