import { describe, expect, it } from 'vitest';
import axios from '../../index.js';

describe('fetch response size errors', () => {
  it('rejects oversized data:// and embedded :// data: URLs before calling fetch', async () => {
    const payload = 'A'.repeat(64);
    for (const url of [
      'data://,' + payload,
      'DATA://,' + payload,
      'data:text/plain,http://example.com/' + payload,
    ]) {
      let fetchCalls = 0;
      const error = await axios
        .get(url, {
          adapter: 'fetch',
          maxContentLength: 16,
          env: {
            async fetch(...args) {
              fetchCalls++;
              return fetch(...args);
            },
          },
        })
        .catch((err) => err);

      expect(error).toBeInstanceOf(axios.AxiosError);
      expect(error.code).toBe(axios.AxiosError.ERR_BAD_RESPONSE);
      expect(error.message).toBe('maxContentLength size of 16 exceeded');
      expect(fetchCalls).toBe(0);
    }
  });
});
