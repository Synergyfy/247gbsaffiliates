import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

type HttpMethod = 'GET' | 'POST' | 'PATCH';

/**
 * Server-to-server client for Central Hub's internal meetings API.
 * Mirrors the existing account-manager bridge: `x-api-key` shared secret and
 * the central user id (derived from the authenticated local user's
 * `mcomUserId`, never from browser input) in the path.
 */
@Injectable()
export class MeetingsCentralClient {
  private readonly logger = new Logger(MeetingsCentralClient.name);

  constructor(
    private readonly config: ConfigService,
    private readonly http: HttpService,
  ) {}

  private get baseUrl(): string {
    return (
      this.config.get<string>('MCOM_CENTRAL_URL') ||
      'http://localhost:3010/api/v1'
    ).replace(/\/+$/, '');
  }

  private get headers(): Record<string, string> {
    return {
      'x-api-key': this.config.get<string>('INTERNAL_API_KEY') || '',
      'content-type': 'application/json',
    };
  }

  private actorPath(actorCentralUserId: string, suffix: string): string {
    return `/affiliate/users/${encodeURIComponent(actorCentralUserId)}/meetings${suffix}`;
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    options: { params?: Record<string, unknown>; data?: unknown } = {},
  ): Promise<T> {
    try {
      const response = await firstValueFrom(
        this.http.request<T>({
          method,
          url: `${this.baseUrl}${path}`,
          headers: this.headers,
          params: options.params,
          data: options.data,
          timeout: 15000,
        }),
      );
      return response.data;
    } catch (error: any) {
      const status = Number(error?.response?.status);
      const data = error?.response?.data;
      if (status >= 400 && status < 500) {
        // Preserve Central Hub's validation/conflict payload and status so
        // the frontend can surface codes like MEETING_SLOT_UNAVAILABLE.
        throw new HttpException(
          data ?? {
            success: false,
            statusCode: status,
            code: 'CENTRAL_REQUEST_FAILED',
            message: 'Central Hub rejected the meeting request.',
          },
          status,
        );
      }
      const message = data?.message || error?.message || 'Central Hub unavailable';
      this.logger.warn(`Central meetings ${method} ${path} failed: ${message}`);
      throw new ServiceUnavailableException({
        code: 'CENTRAL_UNAVAILABLE',
        message:
          'Central Hub is unavailable right now. Meetings could not be loaded or updated; please try again shortly.',
      });
    }
  }

  get<T>(
    actorCentralUserId: string,
    suffix: string,
    params?: Record<string, unknown>,
  ): Promise<T> {
    return this.request<T>('GET', this.actorPath(actorCentralUserId, suffix), {
      params,
    });
  }

  post<T>(
    actorCentralUserId: string,
    suffix: string,
    data?: unknown,
  ): Promise<T> {
    return this.request<T>('POST', this.actorPath(actorCentralUserId, suffix), {
      data,
    });
  }

  patch<T>(
    actorCentralUserId: string,
    suffix: string,
    data?: unknown,
  ): Promise<T> {
    return this.request<T>('PATCH', this.actorPath(actorCentralUserId, suffix), {
      data,
    });
  }
}
