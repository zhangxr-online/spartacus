/*
 * POC: IAS Auth Service
 * 扩展 AuthService，处理三个额外场景：
 * 1. 登录：IAS OIDC → Token Exchange → Commerce token
 * 2. 登出：清除本地 token + 终止 IAS session（end_session_endpoint）
 * 3. 刷新：监听库的 token_received 事件 → 再次 Token Exchange → 新 Commerce token
 *          （angular-oauth2-oidc 配置 automaticSilentRefresh:true 自动完成 IAS 侧刷新）
 */

import { inject, Injectable, OnDestroy, Optional } from '@angular/core';
import { Store } from '@ngrx/store';
import { firstValueFrom, Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import {
  AuthActions,
  AuthConfig,
  AuthMultisiteIsolationService,
  AuthRedirectService,
  AuthService,
  AuthStorageService,
  AuthToken,
  OAuthLibWrapperService,
  OCC_USER_ID_CURRENT,
  RoutingService,
  StateWithClientAuth,
  UserIdService,
} from '@spartacus/core';
import { IasTokenExchangeService } from './ias-token-exchange.service';

@Injectable({ providedIn: 'root' })
export class IasAuthService extends AuthService implements OnDestroy {
  private iasTokenExchangeService = inject(IasTokenExchangeService);
  private authConfig = inject(AuthConfig);

  /**
   * 保存 IAS id_token，用于登出时终止 IAS session
   * setToken(commerceToken) 会覆盖掉 id_token，需要单独保存
   */
  private iasIdToken: string | undefined;

  /**
   * 订阅 angular-oauth2-oidc 的 token_received 事件，
   * 以便在 IAS token 自动刷新后触发新一轮 Token Exchange
   */
  private tokenRefreshSub: Subscription | undefined;

  constructor(
    store: Store<StateWithClientAuth>,
    userIdService: UserIdService,
    oAuthLibWrapperService: OAuthLibWrapperService,
    authStorageService: AuthStorageService,
    authRedirectService: AuthRedirectService,
    routingService: RoutingService,
    @Optional() authMultisiteIsolationService?: AuthMultisiteIsolationService
  ) {
    super(
      store,
      userIdService,
      oAuthLibWrapperService,
      authStorageService,
      authRedirectService,
      routingService,
      authMultisiteIsolationService
    );
  }

  ngOnDestroy(): void {
    this.tokenRefreshSub?.unsubscribe();
  }

  /**
   * 登录：IAS OIDC → Token Exchange → Commerce token
   *
   * 流程：
   * 1. tryLogin()      → angular-oauth2-oidc 处理授权码，存储 IAS tokens
   * 2. getIdToken()    → 取出 IAS id_token（用于换票 + 登出）
   * 3. exchangeToken() → 调用 Commerce /oauth/token 换取 Commerce token
   * 4. setToken()      → 存储 Commerce token，覆盖 IAS token
   * 5. 触发登录完成流程
   * 6. 注册后台刷新监听（自动 token 续期）
   */
  override async checkOAuthParamsInUrl(): Promise<void> {
    try {
      // Step 1: 处理 IAS 授权码回调，获取 IAS tokens
      const loginResult = await this.oAuthLibWrapperService.tryLogin();

      // Step 2: 取出 IAS id_token 并保存（登出时需要用）
      const iasIdToken = this.oAuthLibWrapperService.getIdToken();

      if (!loginResult.result || !iasIdToken) {
        return;
      }

      const isEmulated = await firstValueFrom(this.userIdService.isEmulated());
      const isUsingASMClient = await firstValueFrom(this.isUsingASMClient());

      if (isEmulated || isUsingASMClient) {
        return;
      }

      // Step 3: 用 IAS id_token 换取 Commerce token
      const commerceToken: AuthToken = await firstValueFrom(
        this.iasTokenExchangeService.exchangeToken(iasIdToken)
      );

      // Step 4: 保存 IAS id_token 供登出使用（setToken 会覆盖掉它）
      this.iasIdToken = iasIdToken;

      // Step 5: 存储 Commerce token（覆盖 IAS token）
      this.authStorageService.setToken(commerceToken);

      // Step 6: 标准登录完成流程
      this.userIdService.setUserId(OCC_USER_ID_CURRENT);
      this.store.dispatch(new AuthActions.Login());

      if (loginResult.tokenReceived) {
        this.authRedirectService.redirect();
      }

      // Step 7: 注册后台 token 刷新监听
      // angular-oauth2-oidc 配置了 automaticSilentRefresh:true，
      // 会在 IAS token 过期前自动刷新并触发 token_received 事件
      this.registerTokenRefreshListener();
    } catch (error) {
      console.error('[IasAuthService] Token exchange failed:', error);
    }
  }

  /**
   * 登出：清除本地 token + 跳转 IAS end_session 终止 IAS session
   *
   * 流程：
   * 1. 清除后台刷新订阅
   * 2. 清除本地用户状态（userId、token）
   * 3. Dispatch Logout action
   * 4. 跳转到 IAS end_session_endpoint
   *    IAS 终止 session 后，重定向回 Spartacus 首页
   */
  override coreLogout(): Promise<void> {
    this.setLogoutProgress(true);

    // 停止后台刷新监听
    this.tokenRefreshSub?.unsubscribe();
    this.tokenRefreshSub = undefined;

    // 清除本地状态
    this.userIdService.clearUserId();
    this.oAuthLibWrapperService.logout(); // 清除本地 token，不跳转
    this.store.dispatch(new AuthActions.Logout());
    this.setLogoutProgress(false);

    // 跳转到 IAS end_session 终止 IAS session
    if (this.winRef.isBrowser()) {
      const iasIssuer = this.authConfig.authentication?.baseUrl ?? '';
      const origin = this.winRef.nativeWindow?.location.origin ?? '';

      const endSessionUrl = new URL(`${iasIssuer}/oauth2/logout`);
      endSessionUrl.searchParams.set('post_logout_redirect_uri', origin);

      // 如果有 id_token，加上 hint 帮 IAS 精确识别 session
      if (this.iasIdToken) {
        endSessionUrl.searchParams.set('id_token_hint', this.iasIdToken);
      }

      this.winRef.nativeWindow!.location.href = endSessionUrl.toString();
    }

    return Promise.resolve();
  }

  /**
   * 注册 IAS token 自动刷新监听
   *
   * angular-oauth2-oidc 在 IAS token 到期前自动使用 refresh_token grant 刷新，
   * 刷新成功后触发 token_received 事件。
   * 此处监听该事件，并用新的 IAS id_token 再次换取 Commerce token。
   */
  private registerTokenRefreshListener(): void {
    this.tokenRefreshSub?.unsubscribe();

    this.tokenRefreshSub = this.oAuthLibWrapperService.events$
      .pipe(filter((event) => event.type === 'token_received'))
      .subscribe(() => this.handleBackgroundTokenRefresh());
  }

  /**
   * 处理后台 IAS token 刷新：用新 id_token 再次换取 Commerce token
   */
  private async handleBackgroundTokenRefresh(): Promise<void> {
    const refreshedIdToken = this.oAuthLibWrapperService.getIdToken();

    // id_token 未变化（可能是初始登录事件的重复触发），跳过
    if (!refreshedIdToken || refreshedIdToken === this.iasIdToken) {
      return;
    }

    try {
      const newCommerceToken: AuthToken = await firstValueFrom(
        this.iasTokenExchangeService.exchangeToken(refreshedIdToken)
      );
      this.iasIdToken = refreshedIdToken;
      this.authStorageService.setToken(newCommerceToken);
    } catch (error) {
      console.error('[IasAuthService] Background token exchange failed:', error);
    }
  }
}
