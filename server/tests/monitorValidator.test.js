import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseMonitorInput } from '../src/validators/monitorValidator.js';
import { AppError } from '../src/utils/AppError.js';

function checkAppError(error, expectedStatus, expectedFields) {
  if (!error || typeof error !== 'object') return false;
  if (error.status !== expectedStatus) return false;
  if (!expectedFields) return true;
  if (!error.details) return false;
  const actualFields = Object.keys(error.details).sort();
  const expected = expectedFields.sort();
  return actualFields.length === expected.length &&
    actualFields.every((f, i) => f === expected[i]);
}

describe('monitorValidator - edge cases', () => {
  describe('string fields (name, url)', () => {
    test('rejects empty string', () => {
      assert.throws(
        () => parseMonitorInput({ name: '', url: 'https://example.com' }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('rejects whitespace-only string', () => {
      assert.throws(
        () => parseMonitorInput({ name: '   ', url: 'https://example.com' }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('rejects tabs and newlines only', () => {
      assert.throws(
        () => parseMonitorInput({ name: '\t\n  \t', url: 'https://example.com' }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('trims whitespace from valid string', () => {
      const result = parseMonitorInput({
        name: '  Valid Name  ',
        url: 'https://example.com',
      });
      assert.equal(result.name, 'Valid Name');
    });

    test('preserves internal whitespace after trimming', () => {
      const result = parseMonitorInput({
        name: '  API  Health  Check  ',
        url: 'https://example.com',
      });
      assert.equal(result.name, 'API  Health  Check');
    });

    test('accepts string exactly at max length (80 chars)', () => {
      const name = 'a'.repeat(80);
      const result = parseMonitorInput({ name, url: 'https://example.com' });
      assert.equal(result.name, name);
    });

    test('rejects string over max length (81 chars)', () => {
      const name = 'a'.repeat(81);
      assert.throws(
        () => parseMonitorInput({ name, url: 'https://example.com' }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('rejects non-string name', () => {
      assert.throws(
        () => parseMonitorInput({ name: 123, url: 'https://example.com' }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('rejects non-string url', () => {
      assert.throws(
        () => parseMonitorInput({ name: 'Test', url: 123 }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('rejects array as string field', () => {
      assert.throws(
        () => parseMonitorInput({ name: ['array'], url: 'https://example.com' }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('rejects object as string field', () => {
      assert.throws(
        () => parseMonitorInput({ name: { obj: 'ect' }, url: 'https://example.com' }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('accepts special characters in string', () => {
      const result = parseMonitorInput({
        name: 'API-Monitor_v2.1 (Test)',
        url: 'https://example.com',
      });
      assert.equal(result.name, 'API-Monitor_v2.1 (Test)');
    });

    test('accepts unicode characters in string', () => {
      const result = parseMonitorInput({
        name: 'Monitor für API 🚀',
        url: 'https://example.com',
      });
      assert.equal(result.name, 'Monitor für API 🚀');
    });

    test('rejects url at max length boundary (2049 chars)', () => {
      const url = 'https://example.com' + '/a'.repeat(1015);
      assert.equal(url.length, 2049);
      assert.throws(
        () => parseMonitorInput({ name: 'Test', url }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('accepts url exactly at max length (2048 chars)', () => {
      const url = 'https://example.com' + '/a'.repeat(1015);
      assert.equal(url.length, 2049);
      // Adjust to exactly 2048
      const url2048 = url.substring(0, 2048);
      const result = parseMonitorInput({ name: 'Test', url: url2048 });
      assert.equal(result.url.length, 2048);
    });
  });

  describe('integer fields - boundary validation', () => {
    const intFields = [
      { name: 'intervalSeconds', min: 10, max: 86400 },
      { name: 'expectedStatus', min: 100, max: 599 },
      { name: 'timeoutMs', min: 1000, max: 30000 },
      { name: 'failureThreshold', min: 1, max: 10 },
    ];

    for (const field of intFields) {
      test(`${field.name}: rejects value below minimum (${field.min - 1})`, () => {
        assert.throws(
          () => parseMonitorInput({
            name: 'Test',
            url: 'https://example.com',
            [field.name]: field.min - 1,
          }, { partial: true }),
          (err) => checkAppError(err, 400, [field.name]),
        );
      });

      test(`${field.name}: accepts minimum value (${field.min})`, () => {
        const result = parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          [field.name]: field.min,
        }, { partial: true });
        assert.equal(result[field.name], field.min);
      });

      test(`${field.name}: accepts maximum value (${field.max})`, () => {
        const result = parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          [field.name]: field.max,
        }, { partial: true });
        assert.equal(result[field.name], field.max);
      });

      test(`${field.name}: rejects value above maximum (${field.max + 1})`, () => {
        assert.throws(
          () => parseMonitorInput({
            name: 'Test',
            url: 'https://example.com',
            [field.name]: field.max + 1,
          }, { partial: true }),
          (err) => checkAppError(err, 400, [field.name]),
        );
      });

      test(`${field.name}: rejects float value`, () => {
        assert.throws(
          () => parseMonitorInput({
            name: 'Test',
            url: 'https://example.com',
            [field.name]: field.min + 0.5,
          }, { partial: true }),
          (err) => checkAppError(err, 400, [field.name]),
        );
      });

      test(`${field.name}: rejects negative number`, () => {
        assert.throws(
          () => parseMonitorInput({
            name: 'Test',
            url: 'https://example.com',
            [field.name]: -100,
          }, { partial: true }),
          (err) => checkAppError(err, 400, [field.name]),
        );
      });

      test(`${field.name}: rejects zero`, () => {
        assert.throws(
          () => parseMonitorInput({
            name: 'Test',
            url: 'https://example.com',
            [field.name]: 0,
          }, { partial: true }),
          (err) => checkAppError(err, 400, [field.name]),
        );
      });

      test(`${field.name}: rejects string number`, () => {
        assert.throws(
          () => parseMonitorInput({
            name: 'Test',
            url: 'https://example.com',
            [field.name]: '50',
          }, { partial: true }),
          (err) => checkAppError(err, 400, [field.name]),
        );
      });

      test(`${field.name}: rejects null`, () => {
        assert.throws(
          () => parseMonitorInput({
            name: 'Test',
            url: 'https://example.com',
            [field.name]: null,
          }, { partial: true }),
          (err) => checkAppError(err, 400, [field.name]),
        );
      });

      test(`${field.name}: rejects undefined`, () => {
        assert.throws(
          () => parseMonitorInput({
            name: 'Test',
            url: 'https://example.com',
            [field.name]: undefined,
          }, { partial: true }),
          (err) => checkAppError(err, 400, [field.name]),
        );
      });
    }

    test('accepts all integer fields at valid boundaries together', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
        intervalSeconds: 60,
        expectedStatus: 200,
        timeoutMs: 5000,
        failureThreshold: 3,
      });
      assert.equal(result.intervalSeconds, 60);
      assert.equal(result.expectedStatus, 200);
      assert.equal(result.timeoutMs, 5000);
      assert.equal(result.failureThreshold, 3);
    });

    test('accepts all integer fields at minimum boundaries together', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
        intervalSeconds: 10,
        expectedStatus: 100,
        timeoutMs: 1000,
        failureThreshold: 1,
      });
      assert.equal(result.intervalSeconds, 10);
      assert.equal(result.expectedStatus, 100);
      assert.equal(result.timeoutMs, 1000);
      assert.equal(result.failureThreshold, 1);
    });

    test('accepts all integer fields at maximum boundaries together', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
        intervalSeconds: 86400,
        expectedStatus: 599,
        timeoutMs: 30000,
        failureThreshold: 10,
      });
      assert.equal(result.intervalSeconds, 86400);
      assert.equal(result.expectedStatus, 599);
      assert.equal(result.timeoutMs, 30000);
      assert.equal(result.failureThreshold, 10);
    });
  });

  describe('boolean field (isPaused)', () => {
    test('accepts strict true', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
        isPaused: true,
      });
      assert.equal(result.isPaused, true);
    });

    test('accepts strict false', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
        isPaused: false,
      });
      assert.equal(result.isPaused, false);
    });

    test('rejects number 1 (truthy)', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          isPaused: 1,
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['isPaused']),
      );
    });

    test('rejects number 0 (falsy)', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          isPaused: 0,
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['isPaused']),
      );
    });

    test('rejects string "true"', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          isPaused: 'true',
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['isPaused']),
      );
    });

    test('rejects null', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          isPaused: null,
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['isPaused']),
      );
    });

    test('rejects undefined', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          isPaused: undefined,
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['isPaused']),
      );
    });

    test('rejects array', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          isPaused: [true],
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['isPaused']),
      );
    });

    test('rejects object', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          isPaused: { value: true },
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['isPaused']),
      );
    });
  });

  describe('request body structure', () => {
    test('rejects null body', () => {
      assert.throws(
        () => parseMonitorInput(null),
        (err) => checkAppError(err, 400),
      );
    });

    test('rejects undefined body', () => {
      assert.throws(
        () => parseMonitorInput(undefined),
        (err) => checkAppError(err, 400),
      );
    });

    test('rejects array as body', () => {
      assert.throws(
        () => parseMonitorInput([{ name: 'Test', url: 'https://example.com' }]),
        (err) => checkAppError(err, 400),
      );
    });

    test('rejects string as body', () => {
      assert.throws(
        () => parseMonitorInput('string'),
        (err) => checkAppError(err, 400),
      );
    });

    test('rejects number as body', () => {
      assert.throws(
        () => parseMonitorInput(123),
        (err) => checkAppError(err, 400),
      );
    });
  });

  describe('unknown fields', () => {
    test('reports unknown field in error', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          unknown: 'value',
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['unknown']),
      );
    });

    test('reports multiple unknown fields', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          unknown1: 'value',
          unknown2: 'value',
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['unknown1', 'unknown2']),
      );
    });

    test('reports unknown field together with invalid known fields', () => {
      assert.throws(
        () => parseMonitorInput({
          name: '',
          url: 'https://example.com',
          unknown: 'value',
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['name', 'unknown']),
      );
    });

    test('rejects status field (common mistake)', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          status: 'up',
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['status']),
      );
    });
  });

  describe('full mode (create) - required fields', () => {
    test('requires name on create', () => {
      assert.throws(
        () => parseMonitorInput({ url: 'https://example.com' }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('requires url on create', () => {
      assert.throws(
        () => parseMonitorInput({ name: 'Test' }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('requires both name and url on create', () => {
      assert.throws(
        () => parseMonitorInput({}),
        (err) => checkAppError(err, 400, ['name', 'url']),
      );
    });

    test('requires name even when url is invalid', () => {
      assert.throws(
        () => parseMonitorInput({ url: 'not-a-url' }),
        (err) => {
          const error = err;
          return error && error.status === 400 && error.details && error.details.name === 'Required';
        },
      );
    });

    test('creates monitor with all optional fields omitted', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
      });
      assert.equal(result.name, 'Test');
      assert.equal(result.url, 'https://example.com');
      assert.equal(Object.keys(result).length, 2);
    });

    test('creates monitor with only valid optional fields', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
        intervalSeconds: 120,
        isPaused: true,
      });
      assert.equal(result.name, 'Test');
      assert.equal(result.intervalSeconds, 120);
      assert.equal(result.isPaused, true);
      assert.equal(Object.keys(result).length, 4);
    });
  });

  describe('partial mode (update) - no required fields', () => {
    test('rejects empty body in partial mode', () => {
      assert.throws(
        () => parseMonitorInput({}, { partial: true }),
        (err) => checkAppError(err, 400),
      );
    });

    test('allows single field in partial mode', () => {
      const result = parseMonitorInput({ name: 'Updated' }, { partial: true });
      assert.equal(result.name, 'Updated');
      assert.equal(Object.keys(result).length, 1);
    });

    test('allows multiple fields in partial mode', () => {
      const result = parseMonitorInput({
        name: 'Updated',
        intervalSeconds: 300,
      }, { partial: true });
      assert.equal(result.name, 'Updated');
      assert.equal(result.intervalSeconds, 300);
      assert.equal(Object.keys(result).length, 2);
    });

    test('allows url-only update in partial mode', () => {
      const result = parseMonitorInput({
        url: 'https://updated.example.com',
      }, { partial: true });
      assert.equal(result.url, 'https://updated.example.com');
    });

    test('allows isPaused-only update in partial mode', () => {
      const result = parseMonitorInput({ isPaused: false }, { partial: true });
      assert.equal(result.isPaused, false);
    });

    test('applies validation even in partial mode', () => {
      assert.throws(
        () => parseMonitorInput({
          intervalSeconds: 5, // below minimum
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['intervalSeconds']),
      );
    });

    test('rejects unknown fields in partial mode', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Updated',
          unknown: 'field',
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['unknown']),
      );
    });

    test('requires at least one valid field in partial mode', () => {
      assert.throws(
        () => parseMonitorInput({ unknown: 'field' }, { partial: true }),
        (err) => {
          const error = err;
          return error instanceof AppError && error.details.unknown === 'Unknown field';
        },
      );
    });
  });

  describe('URL validation', () => {
    test('rejects empty url string', () => {
      assert.throws(
        () => parseMonitorInput({ name: 'Test', url: '' }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('rejects whitespace-only url', () => {
      assert.throws(
        () => parseMonitorInput({ name: 'Test', url: '   ' }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('rejects malformed url', () => {
      assert.throws(
        () => parseMonitorInput({ name: 'Test', url: 'not a url' }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('rejects ftp protocol', () => {
      assert.throws(
        () => parseMonitorInput({ name: 'Test', url: 'ftp://example.com' }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('rejects file protocol', () => {
      assert.throws(
        () => parseMonitorInput({ name: 'Test', url: 'file:///etc/passwd' }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('rejects url with credentials', () => {
      assert.throws(
        () => parseMonitorInput({ name: 'Test', url: 'http://user:pass@example.com' }),
        (err) => checkAppError(err, 400, ['url']),
      );
    });

    test('accepts http protocol', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'http://example.com',
      });
      assert.equal(result.url, 'http://example.com');
    });

    test('accepts https protocol', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
      });
      assert.equal(result.url, 'https://example.com');
    });

    test('accepts url with path', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com/api/health',
      });
      assert.equal(result.url, 'https://example.com/api/health');
    });

    test('accepts url with query parameters', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com/health?check=deep',
      });
      assert.equal(result.url, 'https://example.com/health?check=deep');
    });

    test('accepts url with port', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com:8443/health',
      });
      assert.equal(result.url, 'https://example.com:8443/health');
    });

    test('trims whitespace from url', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: '  https://example.com/health  ',
      });
      assert.equal(result.url, 'https://example.com/health');
    });
  });

  describe('error aggregation', () => {
    test('reports all invalid fields together', () => {
      assert.throws(
        () => parseMonitorInput({
          name: '',
          url: 'invalid',
          intervalSeconds: 5,
          expectedStatus: 50,
          isPaused: 'maybe',
        }, { partial: true }),
        (err) => {
          const error = err;
          return error && error.status === 400 && error.details &&
            Object.keys(error.details).length >= 5;
        },
      );
    });

    test('reports invalid known and unknown fields together', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 123,
          unknown1: 'value',
          unknown2: 'value',
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['name', 'unknown1', 'unknown2']),
      );
    });

    test('reports missing required fields with invalid optional fields', () => {
      assert.throws(
        () => parseMonitorInput({
          intervalSeconds: -10,
        }),
        (err) => {
          const error = err;
          return error && error.details &&
            error.details.name === 'Required' &&
            error.details.url === 'Required' &&
            !!error.details.intervalSeconds;
        },
      );
    });

    test('stops early and reports all issues even if first fields are invalid', () => {
      const errors = {};
      try {
        parseMonitorInput({
          name: 'x'.repeat(100),
          url: 'x'.repeat(3000),
          intervalSeconds: 999999,
        });
      } catch (err) {
        if (err instanceof AppError) {
          Object.assign(errors, err.details);
        }
      }
      assert.ok(errors.name);
      assert.ok(errors.url);
      assert.ok(errors.intervalSeconds);
    });
  });

  describe('combined edge cases', () => {
    test('accepts all fields with boundary values', () => {
      const url = ('https://example.com' + '/a'.repeat(1015)).substring(0, 2048);
      const result = parseMonitorInput({
        name: 'a'.repeat(80),
        url,
        intervalSeconds: 10,
        expectedStatus: 599,
        timeoutMs: 1000,
        failureThreshold: 10,
        isPaused: true,
      });
      assert.equal(result.name.length, 80);
      assert.equal(result.url.length, 2048);
      assert.equal(result.intervalSeconds, 10);
      assert.equal(result.expectedStatus, 599);
      assert.equal(result.timeoutMs, 1000);
      assert.equal(result.failureThreshold, 10);
      assert.equal(result.isPaused, true);
    });

    test('accepts all fields with moderate values', () => {
      const result = parseMonitorInput({
        name: 'Production API Monitor',
        url: 'https://api.example.com/health',
        intervalSeconds: 60,
        expectedStatus: 200,
        timeoutMs: 5000,
        failureThreshold: 3,
        isPaused: false,
      });
      assert.equal(Object.keys(result).length, 7);
    });

    test('rejects all fields with invalid values', () => {
      assert.throws(
        () => parseMonitorInput({
          name: '',
          url: 'ftp://bad',
          intervalSeconds: -1,
          expectedStatus: 50,
          timeoutMs: 100,
          failureThreshold: 50,
          isPaused: 'nope',
        }),
        (err) => {
          const error = err;
          return error && error.status === 400 && error.details &&
            Object.keys(error.details).length === 7;
        },
      );
    });

    test('partial mode with valid subset does not validate omitted fields', () => {
      const result = parseMonitorInput({
        name: 'Updated',
      }, { partial: true });
      assert.equal(result.name, 'Updated');
      assert.equal(Object.keys(result).length, 1);
    });

    test('partial mode does not require url validation on name-only update', () => {
      const result = parseMonitorInput({
        name: 'New Name',
      }, { partial: true });
      assert.equal(result.name, 'New Name');
    });
  });

  describe('null and undefined edge cases', () => {
    test('rejects null for string field', () => {
      assert.throws(
        () => parseMonitorInput({
          name: null,
          url: 'https://example.com',
        }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('rejects undefined for string field', () => {
      assert.throws(
        () => parseMonitorInput({
          name: undefined,
          url: 'https://example.com',
        }),
        (err) => checkAppError(err, 400, ['name']),
      );
    });

    test('rejects null for integer field', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          intervalSeconds: null,
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['intervalSeconds']),
      );
    });

    test('rejects undefined for integer field', () => {
      assert.throws(
        () => parseMonitorInput({
          name: 'Test',
          url: 'https://example.com',
          intervalSeconds: undefined,
        }, { partial: true }),
        (err) => checkAppError(err, 400, ['intervalSeconds']),
      );
    });

    test('omitted optional field is not in result', () => {
      const result = parseMonitorInput({
        name: 'Test',
        url: 'https://example.com',
      });
      assert.equal(Object.hasOwn(result, 'isPaused'), false);
    });
  });
});
