// Unit tests for HTTP error normalization and request cancellation helpers.
import axios from 'axios';
import { describe, expect, it } from 'vitest';
import { getApiError, isCanceled } from '../api/http.js';

describe('getApiError', () => {
  it('returns fallback for non-axios errors', () => {
    expect(getApiError(new Error('boom'), 'Custom fallback')).toEqual({
      code: 'UNKNOWN_ERROR',
      status: 0,
      message: 'Custom fallback',
      fieldErrors: {},
    });
  });

  it('returns NETWORK_ERROR when axios has no server response', () => {
    const err = { isAxiosError: true };
    const parsed = getApiError(err);
    expect(parsed.code).toBe('NETWORK_ERROR');
    expect(parsed.status).toBe(0);
    expect(parsed.message).toMatch(/reach the server/i);
  });

  it('extracts code, message, status, and first field error per path', () => {
    const err = {
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Check the highlighted fields.',
            details: [
              { path: 'email', message: 'Invalid email.' },
              { path: 'email', message: 'Duplicate email error should be ignored.' },
              { path: 'password', message: 'Too short.' },
            ],
          },
        },
      },
    };
    expect(getApiError(err)).toEqual({
      code: 'VALIDATION_ERROR',
      status: 400,
      message: 'Check the highlighted fields.',
      fieldErrors: {
        email: 'Invalid email.',
        password: 'Too short.',
      },
    });
  });

  it('detects axios cancellation errors', () => {
    expect(isCanceled(new axios.CanceledError('aborted'))).toBe(true);
    expect(isCanceled(new Error('other'))).toBe(false);
  });
});
