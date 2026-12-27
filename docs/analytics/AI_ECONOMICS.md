# AI Economics and Usage Analytics

## Status and authority

The admin-only `/admin/ai-economics` dashboard reports privacy-conscious operational estimates. `ai_usage` and `entitlement_usage` are server-written; no prompts, story text, child photos, provider bodies, or media URLs are stored. Costs are **ESTIMATED**, never provider-confirmed billed amounts. Missing usage or pricing remains visibly unpriced rather than becoming zero.

Release defaults are `gpt-5.6-sol` for text and vision and `gpt-image-2.6-sunburst` at `1024x1024`, `medium`, PNG for images and edits.

## Effective-dated official pricing

Verified from official OpenAI documentation on December 3, 2026:

- `gpt-5.6-sol`: $5.00/M non-cached input tokens, $0.50/M cached input tokens, and $30.00/M output tokens, effective December 1, 2026.
- [Sunburst](https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst) and [Flare standard pricing](https://developers.openai.com/api/docs/models/gpt-image-2.6-flare), verified December 26, 2026: $5/M text input ($1.25 cached), $8/M image input ($2 cached), $30/M image output. Same standard rates as the December 10 GPT Image 2 correction, not necessarily the same token counts. The detailed estimator leaves ambiguous cached image usage unpriced. The $0.08 provider budget check is a reservation estimate, not a per-image charge or guaranteed ceiling.

Sources: [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [GPT-5.6 Sol](https://developers.openai.com/api/docs/models/gpt-5.6-sol), and [image generation](https://developers.openai.com/api/docs/guides/image-generation).

The forward migration stores those rates server-side with effective dates. Future changes require a new row, not rewritten history. Rates and secrets never belong in React.

## Cost calculation

```text
text estimate = non-cached input × input rate
              + cached input × cached rate
              + output × output rate

image estimate = text input × text-input rate
               + image input × image-input rate
               + image output × image-output rate
```

Provider-reported `input_text_tokens`, `input_image_tokens`, `cached_input_tokens`, and `image_output_tokens` are used when applicable. If a required field/rate is absent, or cached image usage is ambiguous, the estimate is `NULL`. Historical rows are not fabricated. Reconcile estimates to OpenAI billing exports before treating them as financial records.

## Entitlement and reliability boundaries

Every paid AI operation reserves server-authoritative entitlement before provider work: character analysis/portrait, story generation/continuation/suggestion/translation, page illustration/repaint, and cover generation. Monthly allowance is consumed before FIFO permanent purchased credits. Database locking and idempotent request IDs prevent concurrent overspend. Pre-provider failures release the reservation; successful provider work is durably marked before storage/database finalization so reconciliation cannot silently generate twice or refund a completed provider call.

Free accounts have zero included generation units unless an audited complimentary/tester allowance or purchased Starter grant exists. Staff testing is separately cost-capped and audited. Browser state cannot grant credits.

## Launch profitability guardrail

| Offer | Price | Story units | Image units | Directional image cost* | AI-only headroom before text/fees |
|---|---:|---:|---:|---:|---:|
| Starter | $2.99 once | 1 | 10 | $0.63 | $2.36 |
| Family | $12.99/mo | 10 | 100 | $6.28 | $6.71 |
| Creator | $24.99/mo | 25 | 250 | $15.69 | $9.30 |
| Small pack | $4.99 | 3 | 30 | $1.88 | $3.11 |
| Medium pack | $9.99 | 6 | 75 | $4.71 | $5.28 |
| Large pack | $19.99 | 12 | 160 | $10.04 | $9.95 |

\*Directional scenario only: the owner's earlier observation of about $1.13 for roughly 18 images plus text/character work, allocated as $0.06275 per image. It is not isolated image cost or provider-confirmed billing.

Exact realistic and maximum cost remains unavailable until representative modality-token samples exist for each operation. Text, reference-image inputs, retries, Stripe fees, hosting, tax, refunds, and support reduce the displayed headroom. Creator and Large therefore retain concentration risk; do not change prices from this scenario alone.

## Dashboard interpretation

Initial-book metrics combine initial text with only initial page illustrations. Continuations, portraits, repaints, covers, and translations remain separate. Plan margin is labeled **AI GROSS MARGIN ESTIMATE** and excludes every non-AI expense. Sample counts and unpriced-success counts must remain visible. Access is enforced by the authoritative admin profile role in a locked `SECURITY DEFINER` function; normal clients cannot read pricing or raw usage tables.
