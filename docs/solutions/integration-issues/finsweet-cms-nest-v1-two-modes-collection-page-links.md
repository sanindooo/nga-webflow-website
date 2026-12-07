---
title: "Finsweet CMS Nest v1: two modes, and why '#' item links give an empty nest"
module: finsweet-cms-nest
tags: [finsweet, cms-nest, webflow-cms, multi-reference]
problem_type: integration-issue
---

# Finsweet CMS Nest v1: two modes and the `#` link trap

Library: `@finsweet/attributes-cmsnest@1` (v1.12.1). Verified from the raw library source and the live DOM, not from doc summaries.

## Real attribute vocabulary (only these)
- `fs-cmsnest-element="list"` on the parent list, `="nest-target"` (empty div inside each parent item), `="slugs"` (text with comma-separated child slugs).
- `fs-cmsnest-collection="<id>"` on the source list and on every nest-target/slugs element.
- Optional: `fs-cmsnest-empty`, `fs-cmsnest-cache="false"`.
- `nest-source` and `template-reference` do not exist. Doc summaries invented them. The "source" list is any Collection List carrying `fs-cmsnest-collection`; its element value is ignored.

## Mechanism
A **source list** is always needed: a Collection List bound to the whole child collection, tagged `fs-cmsnest-collection="<id>"`, whose items have collection-page links. Each parent card then picks a mode:
- **Slugs mode** (card has a `slugs` element): filters the source by `slugs.includes(lastPathSegment(item.href))`. Needs a text field synced to the multi-reference by an external automation.
- **Fetch mode** (nest-target, no slugs): fetches the card's own collection page, reads that page's nested multi-ref list item hrefs, matches by exact href equality against the source items, injects the matches. The client only edits the multi-ref field. Preferred.

## The trap
Matching is by collection-page link URL. An item link left at `#` (Designer default) never equals `/collection/slug`, so zero matches and an empty nest with no console error. Fix: set the template page's nested list item link to Current Item (`collectionPage`). "Always shows the first item" has the same root cause.

## Debugging
- `curl` the raw library and grep string literals for the real attributes.
- `curl` the published page and grep `href="..."` on both lists to spot `#`.
- Webflow MCP churned and dropped elements on these pages; hand single visible edits (set link, delete element) to the person in the Designer.
- A CMS-sync webhook cannot run in Webflow client-side custom code; it needs an external endpoint with an API token.

See also: `swiper-init-inside-cmsnest-injected-content.md`.
