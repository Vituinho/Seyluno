# Development roadmap

## Implemented locally

1. Guest onboarding, original English lessons, GuessWord, and a journal-based review queue.
2. Writing and grammar practice with labeled rule-based feedback and verified transfer. Browser listening and shadowing activities.
3. A local Worker with D1-backed accounts, idempotent progress synchronization, and two-player private rooms.
4. A provider adapter for structured writing feedback and conversation. Mock contracts are covered by automated tests. A live provider requires authorized configuration and verification.

## Public release gates

- Add email verification and password recovery, stage on the intended Cloudflare plan, and run an independent security review.
- Exercise restore and deletion in staging, profile CPU and D1 use, and test the chosen AI provider.
- Verify browser audio on supported devices and exercise Safari and Firefox. Conduct manual assistive technology review.

## Later course development

Broaden the English course and placement coverage before assigning proficiency estimates. Expand real-time conversations, pronunciation assessment, and regional variants with provider and content review. Future courses require original material and language-specific QA.
