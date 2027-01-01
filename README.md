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
- `startDate` / `endDate`：開催開始日・終了日（YYYY-MM-DD、日本時間。終了日を含む。単日行事は同じ日付）
- `startTime` / `endTime`：開始・終了時刻（24時間制 HH:mm、日本時間。未登録は `null`）
- `location` / `notes`：場所・案内事項（未確認の場合は `null`）

終了済みの行事もJSONから削除せず、月別カレンダー・一覧に残します。

複数日の行事は1件として登録し、開催期間のすべての日付に表示します。時間・場所・案内事項が未登録の場合は項目ごと表示しません。主催者項目は設けません。通知に利用する際も日付・時刻を日本時間として扱い、未登録時刻を推定しません。

諏訪会の公開行事情報と公開サイトの運用仕様は本リポジトリを正本とします。

## 情報管理

2027年1月1日の管理者決定により、公開サイト・公開行事データ、非公開ナレッジ・業務仕様、個人情報を含む業務データの3領域を分離します。非公開ナレッジ・内部業務仕様は諏訪会専用Private Vault、会員名簿・入会申込・出欠回答等は既存の非公開DBの諏訪会用領域で管理し、新規テーブルは業務上必要な段階で整備します。本リポジトリや公開JSONには個人情報・内部資料・認証情報を保存しません。行事通知は公開JSONを参照し、内部運用手順はPrivate Vaultで管理します。
