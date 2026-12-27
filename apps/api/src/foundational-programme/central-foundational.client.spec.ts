import { ServiceUnavailableException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { FoundationalCentralClient } from './central-foundational.client';

function makeConfig(): any {
  return {
    get: jest.fn((key: string) => {
      if (key === 'MCOM_SOLUTIONS_URL') return 'http://localhost:3010';
      if (key === 'MCOM_CLIENT_ID') return '247gbs-affiliate';
      if (key === 'MCOM_CLIENT_SECRET') return 'cs_test_secret';
      return undefined;
    }),
  };
}

describe('FoundationalCentralClient (RS256 M2M Service Mesh)', () => {
  it('mints and caches an RS256 service token and forwards it as Bearer auth', async () => {
    const config = makeConfig();
    const http: any = {
      post: jest.fn().mockReturnValue(
        of({ data: { access_token: 'rs256.service.token', expires_in: 300 } }),
      ),
      request: jest.fn().mockReturnValue(
        of({ data: { success: true, data: [] } }),
      ),
    };

    const client = new FoundationalCentralClient(config, http);
    await client.get('central-am-1', '/enrolments', { status: 'ACTIVE' });
    await client.get('central-am-1', '/submissions');

    // Token minted once and cached for the same scope.
    expect(http.post).toHaveBeenCalledTimes(1);
    expect(http.post).toHaveBeenCalledWith(
      'http://localhost:3010/api/v1/auth/service-token',
      {
        grant_type: 'client_credentials',
        audience: 'mcom-central',
        scope: 'central:read',
      },
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: expect.stringMatching(/^Basic /),
        }),
      }),
    );

    expect(http.request).toHaveBeenCalledTimes(2);
    expect(http.request).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        method: 'GET',
        url: 'http://localhost:3010/api/v1/ecosystem/foundational-programme/staff/central-am-1/enrolments',
        headers: expect.objectContaining({
          Authorization: 'Bearer rs256.service.token',
        }),
      }),
    );
  });

  it('forwards Central Hub 503 FEATURE_DISABLED intact instead of masking as CENTRAL_UNAVAILABLE', async () => {
    const config = makeConfig();
    const featureDisabledPayload = {
      success: false,
      statusCode: 503,
      code: 'FEATURE_DISABLED',
      message: 'Feature "FOUNDATIONAL_PROGRAMME_ENABLED" is disabled',
    };
    const http: any = {
      post: jest.fn().mockReturnValue(
        of({ data: { access_token: 'rs256.service.token', expires_in: 300 } }),
      ),
      request: jest.fn().mockReturnValue(
        throwError(() => ({
          response: { status: 503, data: featureDisabledPayload },
        })),
      ),
    };

    const client = new FoundationalCentralClient(config, http);
    await expect(client.get('central-am-1', '/enrolments')).rejects.toMatchObject({
      status: 503,
      response: featureDisabledPayload,
    });
  });

  it('evicts cached token and retries once on upstream 401, succeeding with fresh token', async () => {
    const config = makeConfig();
    const http: any = {
      post: jest
        .fn()
        .mockReturnValueOnce(of({ data: { access_token: 'stale.token', expires_in: 300 } }))
        .mockReturnValueOnce(of({ data: { access_token: 'fresh.token', expires_in: 300 } })),
      request: jest
        .fn()
        .mockReturnValueOnce(
          throwError(() => ({ response: { status: 401, data: { message: 'Token expired' } } })),
        )
        .mockReturnValueOnce(of({ data: { success: true, data: [{ id: 'enr-1' }] } })),
    };

    const client = new FoundationalCentralClient(config, http);
    const res = await client.get<{ success: boolean; data: Array<{ id: string }> }>(
      'central-am-1',
      '/enrolments',
    );
    expect(res.data).toEqual([{ id: 'enr-1' }]);
    expect(http.post).toHaveBeenCalledTimes(2);
    expect(http.request).toHaveBeenCalledTimes(2);
  });

  it('returns 503 MESH_POLICY_DENIED instead of leaking 401 when retry also fails', async () => {
    const config = makeConfig();
    const http: any = {
      post: jest.fn().mockReturnValue(
        of({ data: { access_token: 'bad.token', expires_in: 300 } }),
      ),
      request: jest.fn().mockReturnValue(
        throwError(() => ({ response: { status: 401, data: { message: 'Invalid signature' } } })),
      ),
    };

    const client = new FoundationalCentralClient(config, http);
    await expect(client.get('central-am-1', '/enrolments')).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(client.get('central-am-1', '/enrolments')).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({ code: 'MESH_POLICY_DENIED' }),
    });
  });
});
