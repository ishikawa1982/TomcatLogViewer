# Tomcat ログビューアー(お試し版)

Tomcat のログファイルをアップロードして、ダッシュボード形式で可視化・分析する Web アプリです。
サーバー不要のブラウザ完結型(React SPA)で、**ログはブラウザ内で解析され外部には送信されません**。

> お試し版はファイルアップロード方式です。ログファイルのリアルタイム監視は今後のバージョンで対応予定です。

## 機能

- **ファイルアップロード**: ドラッグ&ドロップ / ファイル選択(複数可)。Web Worker で解析するため大きなファイルでも UI が固まりません
- **フォーマット自動判定**:
  - アプリログ: Tomcat 標準(JULI)、logback / log4j のよくあるパターン(スタックトレースは前のログに自動結合)
  - アクセスログ: common / combined 形式(末尾の応答時間 `%D`(ミリ秒)/ `%T`(秒)も自動検知)
- **ダッシュボード**:
  - ログ検索フィルター(ログファイル / 期間 / レベル / キーワード)
  - 統計タイル(総件数・ERROR・WARN・INFO・DEBUG)
  - ログレベル分布(ドーナツ)/ エラー発生推移(折れ線)
  - ログ一覧(ページネーション)+ 行クリックでスタックトレース付きの詳細表示
  - エラー上位(例外別の件数・初回/最終発生時刻)
  - アクセス状況(リクエスト数・平均レスポンス時間・エラー率・時間帯別チャート)
  - スローリクエスト上位(URI 別の平均/最大応答時間)
- **サンプルデータ同梱**: 初回画面の「サンプルデータを読み込む」ですぐに試せます

## 使い方

```bash
npm install
npm run dev      # http://localhost:5173 を開く
```

画面にログファイル(例: `catalina.out`, `localhost_access_log.2024-05-15.txt`)を
ドラッグ&ドロップするか、「サンプルデータを読み込む」をクリックしてください。

### その他のコマンド

```bash
npm test         # パーサー・集計ロジックのユニットテスト
npm run build    # 本番ビルド(dist/ に静的ファイルを出力)
npm run preview  # ビルド結果の確認
node scripts/generate-sample-logs.mjs  # サンプルログの再生成
```

## 対応ログ形式

### アプリログ(自動判定)

```
15-May-2024 11:59:58.123 SEVERE [http-nio-8080-exec-1] com.example.Foo.bar メッセージ   ← Tomcat (JULI)
2024-05-15 11:59:58.123 [thread] ERROR com.example.Foo - メッセージ                    ← logback
2024-05-15 11:59:58,123 ERROR [thread] com.example.Foo - メッセージ                    ← log4j
```

レベルは正規化されます(SEVERE→ERROR、WARNING→WARN、FINE→DEBUG など)。

### アクセスログ

Tomcat `AccessLogValve` の common / combined 形式に対応します。
スローリクエスト分析を使うには、`server.xml` の pattern に `%D`(処理時間ミリ秒)を追加してください:

```xml
<Valve className="org.apache.catalina.valves.AccessLogValve"
       pattern="%h %l %u %t &quot;%r&quot; %s %b &quot;%{Referer}i&quot; &quot;%{User-Agent}i&quot; %D" />
```

## 技術構成

- Vite + React + TypeScript
- Recharts(チャート)/ Zustand(状態管理)
- Web Worker によるストリーミングパース
- Vitest(ユニットテスト)

## 今後の予定

- ログファイルのリアルタイム監視(tail + WebSocket)
- ログ検索・エラーログ・アクセスログ等の専用ページ
- ログパターンのユーザー定義
