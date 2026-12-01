# Sales.io Cyber Monday: landing page + $3,500 upsell

Two self-contained HTML pages. No build step, no dependencies. Fonts load from Google Fonts and Fontshare.

```
cybmon-launch/
  index.html           Landing page: Sales.io Community, $97/mo for life (normally $297), ends Fri Dec 4 11:59pm ET
  upgrade/index.html   Upsell: $3,500 Sales.io Program (4 weeks 1:1 + annual group coaching + GrokBot Core)
```

Upload the folder as-is to any static host (Netlify, Vercel, Cloudflare Pages) and you get:
- `/` = landing page
- `/upgrade/` = upsell

## Stripe (live links already wired in)
- Landing "Join Now" buttons: https://buy.stripe.com/00w5kE1Gy86DeFJ4KHd7q2G ($97/mo, Sales.io Community)
- Upsell "Yes, Claim My Spot": https://buy.stripe.com/6oU5kE4SKcmT9lp90Xd7q2H ($3,500, Sales.io Program)

Required setup in Stripe:
1. $97/mo payment link > Edit > After payment > Redirect to `<your domain>/upgrade/`
   (without this, buyers never see the upsell)
2. $3,500 payment link > After payment > your confirmation or onboarding page

## Still to set before launch
- Upsell "No thanks" link: points to the placeholder `/community/welcome`.
  Search `data-decline` in upgrade/index.html and replace the href.
- Tracking: add the Meta pixel / GHL code where the HTML comments say
  "Meta pixel + GHL tracking go here".
- Countdown deadline: `DEADLINE` near the bottom of index.html (2026-12-04 23:59 ET). It never resets.

## Notes
- Stripe links use target="_top", so checkout opens full-window even if the page is embedded.
- Phones get a sticky buy bar; tested at 320, 375 and 430px wide plus desktop.
- One test purchase on a phone before sending traffic, then refund it in Stripe.
