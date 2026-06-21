# Production launch checklist

## Security
- [ ] Add only real production values to Vercel environment variables
- [ ] Keep service-role, Gemini, payment and encryption keys server-only
- [ ] Configure Supabase redirect URL allow list for local, preview and production domains
- [ ] Keep every user table protected by RLS
- [ ] Set `INTERNAL_ADMIN_EMAILS` to your own email only
- [ ] Review privacy policy, terms, AI disclaimer, data export and deletion flow before launch

## Payments
- [ ] Configure Razorpay ₹99/month plan
- [ ] Register `/api/webhooks/razorpay`
- [ ] Subscribe to activated, charged, cancelled, completed, halted, paused events
- [ ] Test duplicate webhook delivery and payment failure
- [ ] Grant/revoke Pro only from verified webhook events

## Operations
- [ ] Validate upload deletion in staging
- [ ] Configure Vercel Cron jobs
- [ ] Add Sentry/PostHog
- [ ] Test mobile layout, Google auth, Calendar OAuth, PDF/DOCX/image ingestion
- [ ] Configure private email/WhatsApp/SMS templates
