/*
 * SPDX-FileCopyrightText: 2026 SAP Spartacus team <spartacus-team@sap.com>
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import localeJa from '@angular/common/locales/ja';
import localeZh from '@angular/common/locales/zh';
import { NgModule } from '@angular/core';
import {
  translationChunksConfig,
  translationsDe,
  translationsEn,
  translationsJa,
  translationsZh,
} from '@spartacus/assets';
import {
  AuthConfig,
  AuthService,
  provideConfig,
  provideConfigFactory,
} from '@spartacus/core';
import { IasAuthService } from '../ias/ias-auth.service';
import {
  defaultCmsContentProviders,
  layoutConfigFactory,
  mediaConfig,
} from '@spartacus/storefront';
import { environment } from '../../environments/environment';
import { spartacusB2bConfigurationProviders } from './spartacus-b2b-configuration.providers';
import { spartacusB2cConfigurationProviders } from './spartacus-b2c-configuration.providers';

registerLocaleData(localeDe);
registerLocaleData(localeJa);
registerLocaleData(localeZh);

/**
 * Extra configuration specific for B2B or B2C sales channel only
 * It's enabled only in our repo via a special environment variable at build time.
 *
 * In customers' applications, either B2B or B2C configuration is used, which is decided
 * at the installation time of Spartacus (i.e. when running `ng add @spartacus/schematics`).
 */
const spartacusChannelSpecificConfigurationProviders = environment.b2b
  ? spartacusB2bConfigurationProviders
  : spartacusB2cConfigurationProviders;

@NgModule({
  providers: [
    provideConfigFactory(layoutConfigFactory),
    provideConfig(mediaConfig),
    ...defaultCmsContentProviders,
    provideConfig({
      pwa: {
        enabled: false,
        addToHomeScreen: true,
      },
    }),
    provideConfig({
      // we bring in static translations to be up and running soon right away
      i18n: {
        resources: {
          en: translationsEn,
          ja: translationsJa,
          de: translationsDe,
          zh: translationsZh,
        },
        chunks: translationChunksConfig,
        fallbackLang: 'en',
      },
    }),

    spartacusChannelSpecificConfigurationProviders,

    // POC: IAS OIDC SSO 配置
    // 当 environment.ias 存在时，覆盖默认的 Commerce OAuth 配置
    ...(environment.ias
      ? [
          // 1. 将 AuthService 替换为 IasAuthService
          //    登录：Token Exchange；登出：IAS end_session；刷新：监听 token_received 再换票
          { provide: AuthService, useExisting: IasAuthService },

          // 2. 覆盖 AuthConfig，将 OIDC 端点指向 IAS
          provideConfig(<AuthConfig>{
            authentication: {
              baseUrl: environment.ias.issuer,
              client_id: environment.ias.clientId,
              client_secret: environment.ias.clientSecret,
              tokenEndpoint: '/oauth2/token',
              loginUrl: '/oauth2/authorize',
              revokeEndpoint: '/oauth2/revoke',
              userinfoEndpoint: '/oauth2/userinfo',
              sendAuthHeaderOnRevoke: false,
              useClientTokens: false,
              customLoginPage: undefined,
              OAuthLibConfig: {
                issuer: environment.ias.issuer,
                scope: 'openid profile email',
                responseType: 'code',
                disablePKCE: false,
                oidc: true,
                strictDiscoveryDocumentValidation: false,
                skipIssuerCheck: false,
                clearHashAfterLogin: true,
                // 让库在 IAS token 过期前自动刷新（使用 refresh_token grant）
                // IasAuthService 监听 token_received 事件并触发新一轮 token exchange
                automaticSilentRefresh: true,
                useSilentRefresh: false,
              },
            },
          }),
        ]
      : []),
  ],
})
export class SpartacusConfigurationModule {}
