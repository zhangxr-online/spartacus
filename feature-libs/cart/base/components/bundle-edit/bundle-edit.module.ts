/*
 * SPDX-FileCopyrightText: 2024 SAP Spartacus team <spartacus-team@sap.com>
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import {
  CmsConfig,
  I18nModule,
  provideDefaultConfig,
  UrlModule,
} from '@spartacus/core';
import {
  IconModule,
  ListNavigationModule,
  MediaModule,
  OutletModule,
  SpinnerModule,
  StarRatingModule,
} from '@spartacus/storefront';
import { AddToCartModule } from '../add-to-cart/add-to-cart.module';
import { ProductListModule } from '../../../../../projects/storefrontlib/cms-components/product/product-list/product-list.module';
import { BundleEditComponent } from './bundle-edit.component';
import { BundleSelectButtonComponent } from './bundle-select-button.component';

@NgModule({
  imports: [
    CommonModule,
    RouterModule,
    UrlModule,
    I18nModule,
    MediaModule,
    SpinnerModule,
    ListNavigationModule,
    StarRatingModule,
    IconModule,
    OutletModule,
    ProductListModule,
    AddToCartModule,
  ],
  providers: [
    provideDefaultConfig(<CmsConfig>{
      cmsComponents: {
        BundleEditComponent: {
          component: BundleEditComponent,
          data: {
            composition: {
              inner: ['BundleSelectButtonComponent'],
            },
          },
        },
        BundleSelectButtonComponent: {
          component: BundleSelectButtonComponent,
        },
      },
    }),
  ],
  declarations: [BundleEditComponent, BundleSelectButtonComponent],
  exports: [BundleEditComponent, BundleSelectButtonComponent],
})
export class BundleEditModule {}
