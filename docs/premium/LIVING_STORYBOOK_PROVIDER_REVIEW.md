# Living Storybooks provider review

Verified: 2026-11-27. This is a release gate, not an activated provider selection. Premium narration and video remain disabled.

## Current candidates

| Provider | Suitable capability | Verified price | Status |
| --- | --- | --- | --- |
| ElevenLabs | Expressive long-form narration | v3 and Multilingual v2: $0.10/1K characters; Flash/Turbo: $0.05/1K characters | Candidate only. DPA, child-data retention, approved voices, and commercial terms still require Owner review. |
| OpenAI | Current story/vision/image provider; possible future speech | Current deployed text model `gpt-5.6-sol`: $4/M input and $20/M output tokens through 2026-11-30 | Do not configure beyond the promotional expiry without a verified successor price. No premium speech model is selected. |
| fal Kling 2.5 Turbo Pro | Low-cost image-to-video candidate | $0.07/output second; $0.35 for 5 seconds | Candidate only. Quality/identity testing and child-image/privacy review are required. |
| fal Kling 3 Pro | Higher-quality image-to-video with reference elements | $0.112/output second without generated audio; $0.168 with audio | Candidate only. Separate narration is preferred until sync/rights are tested. |
| fal Kling 4 | 3–30 second image-to-video, 720p/1080p | $0.157/second at 720p; $0.235/second at 1080p | Candidate only. Higher cost; physical quality testing is required. |
| Runway API | Multi-model video routing | Credits cost $0.01; listed model rates vary by model/second | Candidate only. Exact chosen model, retries, privacy, retention, and commercial terms remain unresolved. |
| Azure Speech | Enterprise speech candidate | Public calculator did not yield a stable, directly citable unit price in this review | Blocked pending an exact region/tier quote and data-processing review. |

Official sources:

- OpenAI pricing: https://developers.openai.com/api/docs/pricing
- OpenAI `gpt-5.6-sol`: https://developers.openai.com/api/docs/models/gpt-5.6-sol
- OpenAI image generation: https://developers.openai.com/api/docs/guides/image-generation
- ElevenLabs API pricing: https://elevenlabs.io/pricing/api
- fal image-to-video catalog: https://fal.ai/explore/image-to-video-apis
- fal model pricing: https://fal.ai/pricing
- Runway API pricing: https://docs.dev.runwayml.com/guides/pricing/

## Video cost envelopes

The table uses the verified fal Kling 2.5 Turbo Pro rate of $0.07 per generated second. It excludes narration, retries, storage, delivery, tax, and payment fees. A production estimate should reserve at least 10% for successful but unusable generations until real quality data exists.

| Pages | 5 sec/page | 8 sec/page | 10 sec/page |
| ---: | ---: | ---: | ---: |
| 6 | $2.10 | $3.36 | $4.20 |
| 10 | $3.50 | $5.60 | $7.00 |
| 15 | $5.25 | $8.40 | $10.50 |
| 24 | $8.40 | $13.44 | $16.80 |
| 30 | $10.50 | $16.80 | $21.00 |

At Kling 3 Pro's $0.112/second, multiply generated seconds by $0.112. A ten-page book is therefore $5.60, $8.96, or $11.20 for 5, 8, or 10 seconds per page before retries and delivery.

For narration, a conservative assumption of 1,000 characters per page costs about $0.10/page on ElevenLabs v3 or $0.05/page on Flash/Turbo. Actual story text must be counted before checkout; playback must reuse cached audio.

## Pricing decision gate

No customer price is approved. A defensible starting floor is verified expected provider cost plus a retry reserve, Stripe fees, storage/delivery, refunds, support, and the intended contribution margin. Until measured quality and retry rates exist, suggested retail pricing is intentionally not written into application configuration.

## Required approvals before activation

1. Run synthetic and then explicitly approved representative child-character quality tests.
2. Review provider commercial-use, training, retention, deletion, subprocessors, and children's-image terms.
3. Select one narration and one video provider/model; pin identifiers and pricing dates.
4. Set server-side per-book budgets, monthly cap, concurrency, retry limit, and approved testing accounts.
5. Approve customer prices, failure/refund policy, music/SFX licensing, and retention/deletion policy.
6. Add a durable worker/queue and signed callback endpoint. The database foundation alone does not process jobs.
