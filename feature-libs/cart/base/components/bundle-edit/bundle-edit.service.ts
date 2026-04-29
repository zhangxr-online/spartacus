/*
 * SPDX-FileCopyrightText: 2024 SAP Spartacus team <spartacus-team@sap.com>
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import { Injectable } from '@angular/core';
import { CartEntryGroupConnector } from '@spartacus/cart/base/core';
import { ActiveCartFacade } from '@spartacus/cart/base/root';
import {
  ProductSearchPage,
  RoutingService,
  SearchConfig,
  UserIdService,
} from '@spartacus/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { take, withLatestFrom } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class BundleEditService {
  private searchResultsSubject = new BehaviorSubject<ProductSearchPage>({});
  searchResults$: Observable<ProductSearchPage> =
    this.searchResultsSubject.asObservable();

  private loadingSubject = new BehaviorSubject<boolean>(false);
  loading$: Observable<boolean> = this.loadingSubject.asObservable();

  constructor(
    protected cartEntryGroupConnector: CartEntryGroupConnector,
    protected activeCartFacade: ActiveCartFacade,
    protected userIdService: UserIdService,
    protected routingService: RoutingService
  ) {}

  loadAllowedProducts(
    entryGroupNumber: number,
    searchConfig?: SearchConfig
  ): void {
    this.loadingSubject.next(true);

    this.activeCartFacade
      .getActiveCartId()
      .pipe(withLatestFrom(this.userIdService.getUserId()), take(1))
      .subscribe(([cartId, userId]: [string, string]) => {
        this.cartEntryGroupConnector
          .getAllowedProducts(userId, cartId, entryGroupNumber, searchConfig)
          .pipe(take(1))
          .subscribe({
            next: (results: ProductSearchPage) => {
              this.searchResultsSubject.next(results);
              this.loadingSubject.next(false);
            },
            error: () => {
              this.loadingSubject.next(false);
            },
          });
      });
  }

  selectProduct(entryGroupNumber: number, productCode: string): void {
    this.activeCartFacade.addToEntryGroup(entryGroupNumber, productCode, 1);
    this.routingService.go({ cxRoute: 'cart' });
  }

  goBackToCart(): void {
    this.routingService.go({ cxRoute: 'cart' });
  }
}
