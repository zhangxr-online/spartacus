/*
 * POC: IAS Token Exchange Service
 * 用 IAS id_token 换取 Commerce access_token
 */

import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthToken, OccConfig } from '@spartacus/core';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class IasTokenExchangeService {
  private http = inject(HttpClient);
  private occConfig = inject(OccConfig);

  /**
   * 用 IAS id_token 换取 Commerce token
   *
   * 调用 Commerce /authorizationserver/oauth/token
   * grant_type=urn:ietf:params:oauth:grant-type:token-exchange
   *
   * 登录和后台 token 刷新均复用此方法：
   * - 登录：初始 IAS id_token
   * - 刷新：angular-oauth2-oidc 自动刷新后的新 IAS id_token
   */
  exchangeToken(iasIdToken: string): Observable<AuthToken> {
    const tokenUrl = `${this.occConfig.backend?.occ?.baseUrl ?? ''}/authorizationserver/oauth/token`;

    const params = new HttpParams()
      .set('grant_type', 'urn:ietf:params:oauth:grant-type:token-exchange')
      .set('client_id', 'mobile_android')
      .set('client_secret', 'secret')
      .set('subject_token', iasIdToken)
      .set('subject_token_type', 'urn:ietf:params:oauth:token-type:id_token');

    return this.http.post<AuthToken>(tokenUrl, params, {
      headers: new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' }),
    });
  }
}
