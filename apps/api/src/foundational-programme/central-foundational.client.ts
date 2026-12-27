import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

type HttpMethod = 'GET' | 'POST';

interface CachedToken {
  token: string;
  expiresAt: number;
}

/**
 * MCOM Service Mesh (M2M) client for Central Hub's Foundational Access
 * Programme staff endpoints.
 *
 * Protocol (per MCOM Backend-to-Backend Skill):
 *  1. Mint a short-lived RS256 service token from
 *     `POST {MCOM_SOLUTIONS_URL}/api/v1/auth/service-token` using Basic auth
 *     (`MCOM_CLIENT_ID:MCOM_CLIENT_SECRET`), `audience: 'mcom-central'`,
 *     and scope `central:read` / `central:issue`.
 *  2. Cache the token in memory (refreshing 60s before expiry).
 *  3. Call Central Hub directly with `Authorization: Bearer <serviceToken>`.
 */
@Injectable()
export class FoundationalCentralClient {
  private readonly logger = new Logger(FoundationalCentralClient.name);
  private readonly tokenCache = new Map<string, CachedToken>();

  constructor(
    private readonly config: ConfigService,
    private readonly http: HttpService,
  ) {}

  private get solutionsRoot(): string {
    const raw =
      this.config.get<string>('MCOM_SOLUTIONS_URL') ||
      this.config.get<string>('MCOM_CENTRAL_URL') ||
      'http://localhost:3010';
    return raw.replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
  }

  private get apiBase(): string {
    return `${this.solutionsRoot}/api/v1`;
  }

  private get clientId(): string {
    return this.config.get<string>('MCOM_CLIENT_ID') || '247gbs-affiliate';
  }

  private get clientSecret(): string {
    const secret = this.config.get<string>('MCOM_CLIENT_SECRET') || '';
    if (!secret) {
      throw new ServiceUnavailableException({
        code: 'MESH_CREDENTIALS_MISSING',
        message: 'MCOM_CLIENT_SECRET is not configured for Service Mesh M2M calls.',
      });
    }
    return secret;
  }

  async getServiceToken(scope: string): Promise<string> {
    const cached = this.tokenCache.get(scope);
    if (cached && cached.expiresAt > Date.now() + 60_000) {
      return cached.token;
    }

    const basic = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    try {
      const { data } = await firstValueFrom(
        this.http.post<{ access_token: string; expires_in?: number }>(
          `${this.apiBase}/auth/service-token`,
          {
            grant_type: 'client_credentials',
            audience: 'mcom-central',
            scope,
          },
          {
            headers: {
              Authorization: `Basic ${basic}`,
              'Content-Type': 'application/json',
            },
            timeout: 8000,
          },
        ),
      );

      if (!data?.access_token) {
        throw new Error('Token endpoint did not return access_token');
      }
      const ttlSeconds = Number(data.expires_in) || 300;
      this.tokenCache.set(scope, {
        token: data.access_token,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
      return data.access_token;
    } catch (error: any) {
      const status = Number(error?.response?.status);
      const msg =
        error?.response?.data?.message || error?.message || 'Service token mint failed';
      this.logger.warn(`Failed to mint RS256 service token (scope="${scope}"): ${msg}`);
      if (status === 400 || status === 403 || status === 401) {
        throw new ServiceUnavailableException({
          code: 'MESH_POLICY_DENIED',
          message:
            'Service Mesh authorization failed. Verify 247gbs-affiliate has central:read / central:issue scopes and is permitted in Central Hub Service Mesh Policy.',
        });
      }
      throw new ServiceUnavailableException({
        code: 'CENTRAL_UNAVAILABLE',
        message: 'Central Hub authentication is currently unavailable. Please try again shortly.',
      });
    }
  }

  private staffPath(staffCentralUserId: string, suffix: string): string {
    return `/ecosystem/foundational-programme/staff/${encodeURIComponent(staffCentralUserId)}${suffix}`;
  }

  private async request<T>(
    method: HttpMethod,
    scope: string,
    path: string,
    options: { params?: Record<string, unknown>; data?: unknown } = {},
    retried = false,
  ): Promise<T> {
    const token = await this.getServiceToken(scope);
    try {
      const response = await firstValueFrom(
        this.http.request<T>({
          method,
          url: `${this.apiBase}${path}`,
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          params: options.params,
          data: options.data,
          timeout: 15000,
        }),
      );
      return response.data;
    } catch (error: any) {
      const status = Number(error?.response?.status);
      const data = error?.response?.data;

      // Cached service token rejected (e.g. signing key rotation or expiry skew):
      // evict and retry once before returning a mesh policy error rather than
      // leaking HTTP 401 to the browser session client.
      if (status === 401) {
        this.tokenCache.delete(scope);
        if (!retried) {
          return this.request<T>(method, scope, path, options, true);
        }
        this.logger.warn(
          `Central foundational ${method} ${path} rejected service token after refresh`,
        );
        throw new ServiceUnavailableException({
          code: 'MESH_POLICY_DENIED',
          message:
            'Service Mesh authentication with Central Hub was rejected. Please verify service token configuration.',
        });
      }

      // Preserve Central Hub's explicit FEATURE_DISABLED 503 so the UI can tell
      // staff the feature flag is off instead of blaming network availability.
      if (status === 503 && data && typeof data === 'object' && data.code === 'FEATURE_DISABLED') {
        throw new ServiceUnavailableException(data);
      }

      if (status >= 400 && status < 500) {
        throw new HttpException(
          data ?? {
            success: false,
            statusCode: status,
            message: 'Central Hub rejected the Foundational Access request.',
          },
          status,
        );
      }
      const message = data?.message || error?.message || 'Central Hub unavailable';
      this.logger.warn(`Central foundational ${method} ${path} failed: ${message}`);
      throw new ServiceUnavailableException({
        code: 'CENTRAL_UNAVAILABLE',
        message: 'Central Hub is unavailable right now. Please try again shortly.',
      });
    }
  }

  get<T>(
    staffCentralUserId: string,
    suffix: string,
    params?: Record<string, unknown>,
  ): Promise<T> {
    return this.request<T>(
      'GET',
      'central:read',
      this.staffPath(staffCentralUserId, suffix),
      { params },
    );
  }

  post<T>(
    staffCentralUserId: string,
    suffix: string,
    data?: unknown,
  ): Promise<T> {
    return this.request<T>(
      'POST',
      'central:issue',
      this.staffPath(staffCentralUserId, suffix),
      { data },
    );
  }

  getEcosystem<T>(
    path: string,
    params?: Record<string, unknown>,
    scope = 'central:read',
  ): Promise<T> {
    return this.request<T>('GET', scope, path, { params });
  }

  postEcosystem<T>(
    path: string,
    data?: unknown,
    scope = 'central:issue',
  ): Promise<T> {
    return this.request<T>('POST', scope, path, { data });
  }
}
