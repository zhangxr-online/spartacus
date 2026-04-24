/**
 * Display template: discount-compare
 *
 * Renders a horizontal scrollable row of bundle option cards.
 * The user clicks a card to select it, then clicks "Choose Option X"
 * to send a choice message back to the agent.
 *
 * Expected data shape: DiscountCompareData (see agent.model.ts)
 * {
 *   intro?: string,
 *   options: Array<{
 *     index: number,
 *     label: string,
 *     recommended?: boolean,
 *     products: Array<{ name: string, imageUrl?: string }>,
 *     bundleName: string,
 *     price: number,
 *     priceBullets: Array<{ label: string, value: string, highlight?: boolean }>,
 *     whyItWorks?: string,
 *   }>
 * }
 *
 * Interaction (wired in assistant-frame.html via delegated msgList click):
 *   - Click card body  → .dc-selected applied (blue border)
 *   - Click Choose btn → sends "I choose option X" to agent
 */

if (!document.getElementById('tpl-style-discount-compare')) {
  const s = document.createElement('style');
  s.id = 'tpl-style-discount-compare';
  s.textContent = `
    .dc-options-grid {
      display: flex;
      flex-direction: row;
      gap: 8px;
      overflow-x: auto;
      padding: 12px;
      scroll-snap-type: x mandatory;
      scroll-behavior: smooth;
      -webkit-overflow-scrolling: touch;
    }
    .dc-options-grid::-webkit-scrollbar { height: 4px; }
    .dc-options-grid::-webkit-scrollbar-thumb { background: #ddd; border-radius: 2px; }

    .dc-option-card {
      flex: 1 1 0;
      min-width: 160px;
      position: relative;
      border: 2px solid #e8e8e8;
      border-radius: 12px;
      padding: 10px;
      cursor: pointer;
      scroll-snap-align: start;
      transition: border-color .2s, background .2s;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .dc-option-card.dc-recommended {
      border-color: #1a8a3a;
      background: #f8fff9;
    }
    .dc-option-card.dc-selected {
      border-color: #0064d9 !important;
      background: #f0f6ff !important;
    }

    .dc-badge {
      position: absolute;
      top: 0;
      right: 0;
      background: #1a8a3a;
      color: #fff;
      font-size: 0.6rem;
      font-weight: 700;
      padding: 3px 7px;
      border-radius: 0 10px 0 8px;
      letter-spacing: 0.04em;
      white-space: nowrap;
    }

    .dc-images {
      display: flex;
      gap: 4px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }
    .dc-img {
      width: 52px;
      height: 52px;
      object-fit: contain;
      border-radius: 6px;
      background: #f5f5f5;
      display: block;
    }
    .dc-img-placeholder {
      width: 52px;
      height: 52px;
      border-radius: 6px;
      background: #f0f0f0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
      color: #bbb;
      font-weight: 700;
    }

    .dc-option-label {
      font-size: 0.78rem;
      font-weight: 700;
      color: #1a1a1a;
      margin-bottom: 2px;
    }
    .dc-bundle-name {
      font-size: 0.82rem;
      font-weight: 700;
      color: #1a1a1a;
      margin-bottom: 2px;
    }
    .dc-price {
      font-size: 1rem;
      font-weight: 700;
      color: #0a6640;
      margin: 4px 0 6px;
    }

    .dc-bullets {
      list-style: disc;
      padding-left: 14px;
      font-size: 0.74rem;
      color: #555;
      margin: 0 0 6px;
      flex: 1;
    }
    .dc-bullets li { margin-bottom: 2px; }
    .dc-bullets li.dc-hl { color: #1a8a3a; font-weight: 600; }

    .dc-why {
      font-size: 0.72rem;
      color: #888;
      font-style: italic;
      padding: 5px 7px;
      background: #f8f8f8;
      border-radius: 6px;
      margin-bottom: 8px;
    }

    .dc-choose-btn {
      margin-top: auto;
    }

    .dc-intro {
      padding: 10px 12px 0;
      font-size: 0.82rem;
      color: #555;
      line-height: 1.5;
      white-space: pre-line;
    }
  `;
  document.head.appendChild(s);
}

// eslint-disable-next-line no-undef
registerTemplate('discount-compare', function renderDiscountCompare(data) {
  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(n) {
    return '$' + Number(n).toFixed(2);
  }

  const cards = (data.options ?? []).map((opt) => {
    const badge = opt.recommended
      ? `<div class="dc-badge">✓ RECOMMENDED</div>`
      : '';

    const images = (opt.products ?? []).map((p) =>
      p.imageUrl
        ? `<img class="dc-img" src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">`
        : `<div class="dc-img-placeholder" title="${esc(p.name)}">${esc(p.name.charAt(0).toUpperCase())}</div>`
    ).join('');

    const bullets = (opt.priceBullets ?? []).map((b) => {
      const text = b.value ? `${esc(b.label)}: <strong>${esc(b.value)}</strong>` : esc(b.label);
      return `<li class="${b.highlight ? 'dc-hl' : ''}">${text}</li>`;
    }).join('');

    const why = opt.whyItWorks
      ? `<p class="dc-why"><em>Why it works:</em> ${esc(opt.whyItWorks)}</p>`
      : '';

    return `
      <div class="dc-option-card${opt.recommended ? ' dc-recommended' : ''}">
        ${badge}
        <div class="dc-images">${images}</div>
        <div class="dc-option-label">${esc(opt.label)}</div>
        <div class="dc-bundle-name">${esc(opt.bundleName)}</div>
        <div class="dc-price">${fmt(opt.price)}</div>
        <ul class="dc-bullets">${bullets}</ul>
        ${why}
        <button class="dc-choose-btn template-cta-btn" data-option-index="${esc(String(opt.index))}">
          Choose Option ${esc(String(opt.index))}
        </button>
      </div>`;
  }).join('');

  const intro = data.intro
    ? `<div class="dc-intro">${esc(data.intro)}</div>`
    : '';

  return `
    <div class="template-card">
      ${intro}
      <div class="dc-options-grid">${cards}</div>
    </div>`;
});
