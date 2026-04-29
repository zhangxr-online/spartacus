/*
 * SPDX-FileCopyrightText: 2024 SAP Spartacus team <spartacus-team@sap.com>
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Facet, ProductSearchPage } from '@spartacus/core';
import { ICON_TYPE } from '@spartacus/storefront';
import { Observable, Subscription } from 'rxjs';
import { BundleEditService } from './bundle-edit.service';

@Component({
  selector: 'cx-bundle-edit',
  templateUrl: './bundle-edit.component.html',
})
export class BundleEditComponent implements OnInit, OnDestroy {
  entryGroupNumber: number;
  searchResults$: Observable<ProductSearchPage>;
  loading$: Observable<boolean>;

  iconTypes = ICON_TYPE;

  currentPage = 0;
  currentSort = 'relevance';
  currentQuery = '';

  private facetExpandState = new Map<string, boolean>();
  private facetVisibleCount = new Map<string, number>();

  private subscription = new Subscription();

  constructor(
    protected bundleEditService: BundleEditService,
    protected route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.searchResults$ = this.bundleEditService.searchResults$;
    this.loading$ = this.bundleEditService.loading$;

    this.subscription.add(
      this.route.params.subscribe((params) => {
        this.entryGroupNumber = +params['entryGroupNumber'];
        this.search();
      })
    );
  }

  search(): void {
    this.bundleEditService.loadAllowedProducts(this.entryGroupNumber, {
      currentPage: this.currentPage,
      sort: this.currentSort,
      filters: this.currentQuery || undefined,
    });
  }

  sortList(sortCode: string): void {
    this.currentSort = sortCode;
    this.currentPage = 0;
    this.search();
  }

  changePage(page: number): void {
    this.currentPage = page;
    this.search();
  }

  toggleFacet(facetQuery: string): void {
    this.currentQuery = facetQuery;
    this.currentPage = 0;
    this.search();
  }

  selectProduct(productCode: string): void {
    this.bundleEditService.selectProduct(
      this.entryGroupNumber,
      productCode
    );
  }

  goBack(): void {
    this.bundleEditService.goBackToCart();
  }

  toggleFacetGroup(facet: Facet): void {
    const key = facet.name || '';
    this.facetExpandState.set(key, !this.isFacetExpanded(facet));
  }

  isFacetExpanded(facet: Facet): boolean {
    const key = facet.name || '';
    if (!this.facetExpandState.has(key)) {
      this.facetExpandState.set(key, true);
    }
    return this.facetExpandState.get(key)!;
  }

  getTopValueCount(facet: Facet): number {
    return facet.topValueCount && facet.topValueCount > 0
      ? facet.topValueCount
      : facet.values?.length || 0;
  }

  getFacetVisibleCount(facet: Facet): number {
    const key = facet.name || '';
    if (!this.facetVisibleCount.has(key)) {
      this.facetVisibleCount.set(key, this.getTopValueCount(facet));
    }
    return this.facetVisibleCount.get(key)!;
  }

  showMoreFacetValues(facet: Facet): void {
    const key = facet.name || '';
    this.facetVisibleCount.set(key, facet.values?.length || 0);
  }

  showLessFacetValues(facet: Facet): void {
    const key = facet.name || '';
    this.facetVisibleCount.set(key, this.getTopValueCount(facet));
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
