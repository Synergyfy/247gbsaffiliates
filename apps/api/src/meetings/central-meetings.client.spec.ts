import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { MeetingsCentralClient } from './central-meetings.client';

function buildHarness() {
  const http = { request: jest.fn() };
  const config = {
    get: jest.fn((key: string) => {
      if (key === 'MCOM_CENTRAL_URL') return 'http://central.test/api/v1';
      if (key === 'INTERNAL_API_KEY') return 'secret-key';
      return undefined;
    }),
  };
  const client = new MeetingsCentralClient(config as never, http as never);
  return { client, http };
}

describe('MeetingsCentralClient', () => {
  it('calls Central Hub internal meeting endpoints with the actor central id and api key', async () => {
    const { client, http } = buildHarness();
    http.request.mockReturnValue(of({ data: { items: [] } }));

    await client.get('central-user-1', '/summary');

    expect(http.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        url: 'http://central.test/api/v1/affiliate/users/central-user-1/meetings/summary',
        headers: expect.objectContaining({ 'x-api-key': 'secret-key' }),
      }),
    );
  });

  it('preserves 4xx conflict payloads from Central Hub', async () => {
    const { client, http } = buildHarness();
    http.request.mockReturnValue(
      throwError(() => ({
        response: {
          status: 409,
          data: {
            success: false,
            code: 'MEETING_SLOT_UNAVAILABLE',
            message: 'Slot taken',
          },
        },
      })),
    );

    await expect(client.post('central-user-1', '/m-1/accept')).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({
        code: 'MEETING_SLOT_UNAVAILABLE',
        message: 'Slot taken',
      }),
    });
  });

  it('maps upstream 5xx/network errors to CENTRAL_UNAVAILABLE', async () => {
    const { client, http } = buildHarness();
    http.request.mockReturnValue(
      throwError(() => ({ response: { status: 503, data: { message: 'down' } } })),
    );

    await expect(client.get('central-user-1', '')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
