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
import { AuthConfig, provideConfig, provideConfigFactory } from '@spartacus/core';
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
          provideConfig(<AuthConfig>{
            authentication: {
              // 指向 IAS 而不是 Commerce authorizationserver
              baseUrl: environment.ias.issuer,
              client_id: environment.ias.clientId,
              client_secret: environment.ias.clientSecret,
              // IAS OIDC 标准端点（相对路径，自动拼接 baseUrl）
              tokenEndpoint: '/oauth2/token',
              loginUrl: '/oauth2/authorize',
              revokeEndpoint: '/oauth2/logout',
              userinfoEndpoint: '/oauth2/userinfo',
              // 关闭 Commerce 特有配置，IAS 不需要
              sendAuthHeaderOnRevoke: false,
              useClientTokens: false,
              // 清除 Commerce 自定义登录页（使用 IAS 登录页）
              customLoginPage: undefined,
              // 开启标准 OIDC 模式
              OAuthLibConfig: {
                issuer: environment.ias.issuer,
                scope: 'openid profile email',
                responseType: 'code',
                disablePKCE: false,
                oidc: true,
                strictDiscoveryDocumentValidation: false,
                skipIssuerCheck: false,
                clearHashAfterLogin: true,
              },
            },
          }),
        ]
      : []),
  ],
})
export class SpartacusConfigurationModule {}
