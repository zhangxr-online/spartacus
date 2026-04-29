/*
 * SPDX-FileCopyrightText: 2024 SAP Spartacus team <spartacus-team@sap.com>
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ActiveCartFacade } from '@spartacus/cart/base/root';
import { Product } from '@spartacus/core';
import { ProductListItemContext } from '@spartacus/storefront';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'cx-bundle-select-button',
  template: `
    <button
      class="btn btn-primary btn-block"
      type="button"
      (click)="select()"
    >
      {{ 'bundleEdit.select' | cxTranslate }}
    </button>
  `,
})
export class BundleSelectButtonComponent implements OnInit, OnDestroy {
  private product: Product;
  private entryGroupNumber: number;
  private subscription = new Subscription();

  constructor(
    protected productListItemContext: ProductListItemContext,
    protected activeCartFacade: ActiveCartFacade,
    protected route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.subscription.add(
      this.productListItemContext.product$
        .pipe(filter((p) => !!p))
        .subscribe((product) => {
          this.product = product;
        })
    );

    this.subscription.add(
      this.route.params.subscribe((params) => {
        this.entryGroupNumber = +params['entryGroupNumber'];
      })
    );
  }

  select(): void {
    if (this.product?.code && this.entryGroupNumber) {
      this.activeCartFacade.addToEntryGroup(
        this.entryGroupNumber,
        this.product.code,
        1
      );
    }
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
