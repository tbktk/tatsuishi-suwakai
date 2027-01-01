# 諏訪会：行事リマインド試験導入

2027-01-01 15:03 JST、PLから松倉会長の試験導入了承を報告。今回の範囲は2027-01-09に「鳥追い祭り・お炊き上げ」の前日通知を諏訪会LINEグループへ一度自動送信するところまで。第一段階は架空データ用の既存検証LINEグループでの自動通知。受信を人が確認できた後に本番接続・予定登録を行う。送信の時刻は18:00 JSTを提案し、実行者が登録時に確認する。

## 方式・データ

[年間行事JSON](https://tbktk.github.io/tatsuishi-suwakai/data/events.json)を実行時に取得し、対象ID・名称・日付を照合。未登録項目を補完しない。日付・時刻はJST。行事名・日付・登録済み時間・場所・案内・行事ページリンクだけのLINE通知を作る。本文の自由生成や他のLINE会話の取得、OpenAI API呼出しは不要。認可・事業成果の境界を保つ。

2026-12-26に成立したUbuntuのloopback Webhook・HMAC署名照合・乱数によるグループ固定・LINE Push API方式を継承。既存の検証用Funnelパス `/windshift-line-validation` とポート18731を、空いている場合のみ一時使用する。既存経路の前後同一性、パス所有を確認し、パスだけ解除する。旧検証資産は変更しない。認証情報やgroupIdはUbuntuの実行者専用ディレクトリ（0600）へ保存し、Git・LINEグループ・チャットへ出力しない。検証用と本番用はLINE公式アカウント・グループ・保存先を分離する。同一経路を使い回すが同時に起動しない。

送信時は無料配信枠（日本のコミュニケーションプラン月200通）と消費数・グループ人数を確認。超過・未確認なら送信しない。送信前に送信権をローカルに一度だけ確保し、API受付IDと状態を記録する。結果不明時に再送しない。実際の受信はグループ画面で確認する。生の通信本文・認証値は記録しない。テスト後、Webhookを無効化してよい。前日通知はPush APIのみなのでWebhook常時稼働は不要。既存顧客向けLINE・Stripe経路に影響させない。

## 検証用グループ（本人操作）

1. 以前の検証用LINE公式アカウントを使用する。LINE Developersでグループ参加を許可し、あいさつ・自動応答を無効化、無料プランと残枠を確認する。チャネルアクセストークン・チャネルシークレットを用意する。秘密値はUbuntu端末の非表示入力に限る。
2. Ubuntuにスクリプトを配置し、`python3 line-reminder.py test` を実行する。指定されたWebhook URLを検証チャネルに設定し、検証と利用を有効化。アカウントを検証グループに招待して、端末のランダムな「連携 …」をその検証グループに送る。表示されたグループ名を確認しYESと入力する。
3. 連携後は経路が復元され、30秒後に自動送信を試みる。端末の `EXISTING_ROUTES_RESTORED=PASS` と `LINE_PUSH_ACCEPTED=PASS`、LINE画面に検証用通知が到着したことを確認する。検証チャネルのWebhook利用を無効化。受付と到着は区別する。

## 本番接続準備（検証用通知の受信確認後）

1. 本番専用LINE公式アカウントを無料プランで用意し、グループ参加許可・自動応答停止。検証用のアカウントと混用しない。松倉会長の試験導入了承はPL報告に基づく。本番グループ名・接続先・日時を確認する。
2. 同じUbuntu、同じスクリプトで `python3 line-reminder.py prepare-production`。実際の検証通知受信を確認した旨を入力し、専用アカウントと本番グループのペアリング。前述のWebHook・連携操作を行い、グループ名を確認する。ペアリングだけで通知は送らない。経路復元後にWebhookを無効化。
3. `python3 line-reminder.py arm` を実行し、対象と送信時刻（1月9日18:00 JST）を確認する。既存Ubuntuのcronサービスを利用し、既存crontabは保持する。送信可能時間帯は同日18:00〜18:14 JSTのみ、送信は一度。サーバー停止や認証失効等があれば送信できず、勝手な再送はしない。登録・受信確認が済むまで運用開始済みとしない。
4. 1月9日、`~/.local/share/suwakai-reminder/production/run.log` と `receipt.json` の受付を確認し、グループ画面で受信確認。受付不明・失敗なら管理者が状況と時刻を判断する。試験導入終了後、`crontab -e` で「# suwakai-torioi-20270109」の行のみ削除。実行年月日ガードがあるため翌年送信することはない。トークンの失効・保存データ削除は本番継続判断後に行う。

## 品質確認

`python3 scripts/test-line-reminder.py` は合成データとモックだけを用いる。実LINEのWebhook、既存Ubuntuポート・経路、認証、残り通数、接続先、実際の自動通知は本人環境での受入が必要。試行中に設定エラーが起きた場合は、ログと確認された状態を共有し、秘密値を送らない。

参照：[LINEグループトーク](https://developers.line.biz/ja/docs/messaging-api/group-chats/)、[Webhook署名](https://developers.line.biz/ja/docs/messaging-api/verify-webhook-signature/)、[Push API・リトライキー](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)、[Tailscale Funnel](https://tailscale.com/docs/reference/tailscale-cli/funnel)。

## 2027-01-01 15:24 JST：検証用LINE実通信の受入結果

実行者による検証用グループでの通知受信確認と端末出力の報告に基づき、既存Ubuntu上の自動送信の実証を合格とする。

- `PAIRING=PASS`：検証グループのペアリング成功。
- `EXISTING_ROUTES_RESTORED=PASS`：ペアリング経路の終了と既存Funnel経路の復元成功。
- `QUOTA_CHECK=PASS`：無料配信枠の判定成功。
- `LINE_PUSH_ACCEPTED=PASS`：LINE Push API受付成功。
- 実際の検証用グループへの通知到着も実行者が確認。API受付とは区別して記録する。

この結果により本番接続準備へ進む。専用本番アカウントのペアリング、2027-01-09 18:00 JSTの実行予定登録、同日の本番受信は未確認。検証用Webhookは利用終了後に無効化し、本番用のペアリング後も無効化する。認証情報・グループIDは記録しない。
