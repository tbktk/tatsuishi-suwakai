This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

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

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## 行事カレンダー

`public/data/events.json` が行事データの正本です。行事を追加・変更すると、
トップページの開催予定と `/events/` の月別カレンダー・行事一覧に反映されます。
GitHub Pages での公開JSONは `/tatsuishi-suwakai/data/events.json` です。
将来の通知処理でも同じデータを参照できます。

- `id`：行事ごとの一意で変更しない識別子
- `name`：行事名
- `startAt` / `endAt`：開始・終了日時（ISO 8601、日本時間は `+09:00`）
- `organizer`：主催者
- `location` / `notes`：場所・案内事項（未確認の場合は `null`）

終了済みの行事もJSONから削除せず、月別カレンダー・一覧に残します。
