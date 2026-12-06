# Eric Lin's Portfolio

A website to showcase my work and a little about myself! Built with [Next](https://nextjs.org/), [GSAP](https://gsap.com/), [Locomotive Scroll](https://scroll.locomotive.ca/), and [Three.js](https://threejs.org/). View the [live site](https://lineric.vercel.app/) deployed on Vercel.

## Fonts

[Geist](https://vercel.com/font)
[Montserrat](https://fonts.google.com/specimen/Montserrat)
[Boldonse](https://fonts.google.com/specimen/Boldonse?preview.script=Latn)

## Blog likes and views

Counters are shared by all visitors and stored in Supabase.

1. Create a Supabase project and run `supabase/migrations/20261206000000_blog_post_unique_views.sql` in the SQL editor.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key (`sb_publishable_...`, found under **Settings → API Keys**).
3. Restart the dev server.

Without the env vars the counters are hidden and the site builds normally.

## Deployment

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## License

This project is licensed under Eric's Protective License - see the [LICENSE](LICENSE) file for details.
