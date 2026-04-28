/*
 * SPDX-FileCopyrightText: 2026 SAP Spartacus team <spartacus-team@sap.com>
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import { Inject, Injectable, OnDestroy } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { WindowRef } from '@spartacus/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AgentService } from './agent.service';
import { environment } from '../environments/environment';
import { UserAccountFacade } from '@spartacus/user/account/root';

export interface BubbleAction {
  actionType: 'sendMessage' | 'cancel';
  variant?: 'primary' | 'secondary';
  content: string;
  value?: string;
}

export interface ComplexBubbleOptions {
  alert?: string;
  alertColor?: string;
  title?: string;
  content: string;
  actions?: BubbleAction[];
  duration?: number;
}

@Injectable({ providedIn: 'root' })
export class AssistantWidgetService implements OnDestroy {
  /**
   * Returns a time-aware greeting with the user's first name when available.
   * e.g. "Good Morning, William!" or "Good Evening!" for anonymous visitors.
   */
  getGreeting(): Observable<string> {
    const hour = new Date().getHours();
    let timeOfDay: string;
    if (hour < 12) {
      timeOfDay = 'Good Morning';
    } else if (hour < 18) {
      timeOfDay = 'Good Afternoon';
    } else {
      timeOfDay = 'Good Evening';
    }

    return this.userAccountFacade.get().pipe(
      map((user) => {
        const name = user?.firstName?.trim();
        return name ? `${timeOfDay}, ${name}!` : `${timeOfDay}!`;
      })
    );
  }

  private readonly abandonmentListener = () =>
    this.getGreeting().subscribe((greeting) => {
      this.alert({
        title: greeting,
        content:
          "I noticed you've been in the cart page for a while. 😊\nI can assist you with:",
        actions: [
          {
            actionType: 'sendMessage',
            variant: 'secondary',
            content: 'Get discounts!',
            value: 'Recommend exclusive discounts for my cart items.',
          },
          {
            actionType: 'cancel',
            variant: 'secondary',
            content: 'Keep browsing.',
          },
        ],
      });
    });

  private readonly agentSendListener = (e: Event) => {
    const { message, contextId } = (e as CustomEvent).detail;
    const widgetEl = this.document.getElementById('cx-assistant-widget') as any;
    this.agentService.call(message, contextId ?? null).subscribe({
      next: (reply) => {
        widgetEl?.relayToFrame({
          type: 'assistant-inject-response',
          agentReply: reply.reply,
          contextId: reply.contextId,
        });
      },
      error: () => {
        widgetEl?.relayToFrame({
          type: 'assistant-inject-response',
          agentReply: 'Sorry, something went wrong. Please try again.',
          contextId: null,
        });
      },
    });
  };

  constructor(
    @Inject(DOCUMENT) protected document: Document,
    protected windowRef: WindowRef,
    protected userAccountFacade: UserAccountFacade,
    protected agentService: AgentService
  ) {}

  initialize(): void {
    if (!this.windowRef.isBrowser()) {
      return;
    }
    const el = this.document.getElementById('cx-assistant-widget');
    if (el) {
      el.setAttribute('client-id',     environment.agentClientId);
      el.setAttribute('client-secret', environment.agentClientSecret);
      el.addEventListener('assistant-send', this.agentSendListener);
    }
    this.windowRef.nativeWindow?.addEventListener('cart:abandoned', this.abandonmentListener);
  }

  alert(message: string, options?: { onClickPrompt?: string; duration?: number }): void;
  alert(complexOptions: ComplexBubbleOptions): void;
  alert(
    messageOrOptions: string | ComplexBubbleOptions,
    options?: { onClickPrompt?: string; duration?: number }
  ): void {
    const el = this.document.getElementById('cx-assistant-widget') as any;
    el?.alert(messageOrOptions, options);
  }

  ngOnDestroy(): void {
    this.windowRef.nativeWindow?.removeEventListener('cart:abandoned', this.abandonmentListener);
    const el = this.document.getElementById('cx-assistant-widget');
    el?.removeEventListener('assistant-send', this.agentSendListener);
  }
}
