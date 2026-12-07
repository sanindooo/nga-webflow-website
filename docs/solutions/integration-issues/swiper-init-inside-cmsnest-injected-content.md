---
title: "Swiper (and any init JS) inside Finsweet CMS Nest injected content"
module: finsweet-cms-nest
tags: [swiper, finsweet, cms-nest, modals, init-timing]
problem_type: integration-issue
---

# Init JS for CMS Nest injected markup

Any JS (Swiper, GSAP, SplitText, listeners) that targets markup injected by CMS Nest (for example per-item modals) does not initialise on its own. The init runs on page load / `Webflow.push`, but CMS Nest injects the markup afterwards, so injected `.swiper` elements never get `new Swiper()` and slides just stack.

## Fix
Re-run the init in CMS Nest's completion callback:

```ts
window.fsAttributes.push(['cmsnest', () => swiperSliders()])
```

`fsAttributes` is a queue, so order against the cmsnest `<script>` tag does not matter. Place it after the init function is defined, in the bundle or in footer custom code, not both.

## Three guards (each breaks it if omitted)
1. `if (el.swiper) return` inside the per-element loop. The callback re-runs the whole init, so page-level sliders would otherwise double-init.
2. Scope pagination and nav to the element (`el.querySelector('.swiper-pagination')`), not the global string, or every modal shares the first bar.
3. `observer: true, observeParents: true`. Modals are `display: none` until opened, so Swiper measures a zero-width element. The observer re-measures on open (fallback: `el.swiper.update()` on modal open).

The re-init needs the full original config. Adding only the observer flags gives no pagination, loop or styles.

See also: `finsweet-cms-nest-v1-two-modes-collection-page-links.md`, `docs/reference/swiper-slider-setup.md`.
