# ⚡ クイックスタートガイド

## 最速でプレイする方法（1分）

1. このフォルダの全ファイルをGitHubリポジトリにアップロード
2. Settings → Pages → Source: main → Save
3. `https://ユーザー名.github.io/リポジトリ名/` にアクセス
4. プレイ開始！

**これだけ！** デモ用Firebaseが設定済みなので、すぐに遊べます。

---

# 🔧 カスタムFirebaseセットアップ（オプション）

## Firebase設定手順

### 1. Firebaseプロジェクトの作成

1. [Firebase Console](https://console.firebase.google.com/)にアクセス
2. 「プロジェクトを作成」をクリック
3. プロジェクト名を入力（例：debate-battle-arena）
4. Googleアナリティクスは無効でOK
5. 「プロジェクトを作成」をクリック

### 2. Realtime Databaseの設定

1. 左メニューから「Realtime Database」を選択
2. 「データベースを作成」をクリック
3. ロケーションを選択（アジアなら「singapore」など）
4. セキュリティルールは「テストモードで開始」を選択
5. 「有効にする」をクリック

### 3. セキュリティルールの設定

Realtime Databaseのルールタブで以下を設定：

```json
{
  "rules": {
    "rooms": {
      "$roomId": {
        ".read": true,
        ".write": true,
        ".validate": "newData.hasChildren(['created', 'host', 'state'])"
      }
    }
  }
}
```

### 4. Firebaseアプリの設定を取得

1. プロジェクトの設定（歯車アイコン）→「プロジェクトの設定」
2. 「全般」タブの下部「マイアプリ」セクション
3. 「</> (ウェブ)」アイコンをクリック
4. アプリのニックネームを入力（例：debate-web）
5. 「アプリを登録」をクリック
6. 表示される設定をコピー

### 5. firebase-config.jsの更新

`firebase-config.js`ファイルを開き、コピーした設定で置き換え：

```javascript
const firebaseConfig = {
    apiKey: "あなたのAPIキー",
    authDomain: "あなたのプロジェクト.firebaseapp.com",
    databaseURL: "https://あなたのプロジェクト-default-rtdb.firebaseio.com",
    projectId: "あなたのプロジェクト",
    storageBucket: "あなたのプロジェクト.appspot.com",
    messagingSenderId: "数字",
    appId: "アプリID"
};
```

## GitHub Pagesでの公開

### 1. GitHubリポジトリの準備

1. GitHubで新しいリポジトリを作成
2. 以下のファイルをアップロード：
   - `index.html`
   - `style.css`
   - `multiplayer.js`
   - `firebase-config.js`（設定済みのもの）

### 2. GitHub Pagesの有効化

1. リポジトリの「Settings」タブ
2. 左メニューの「Pages」
3. Source: 「Deploy from a branch」
4. Branch: 「main」（または「master」）、フォルダ: 「/ (root)」
5. 「Save」をクリック

### 3. アクセス

数分後、以下のURLでアクセス可能：
`https://あなたのユーザー名.github.io/リポジトリ名/`

## 使い方

### ゲームの開始

1. ホストが「新しいルームを作成」をクリック
2. **ホストのみがOpenAI APIキーを入力**（全員で共有されます）
3. ルームコードを他のプレイヤーに共有
4. 他のプレイヤーはルームコードを入力して参加（APIキー不要）

### プレイの流れ

1. **チーム選択**: 名前を入力して赤か青のチームを選択
2. **お題提案**: 全員がディベートのお題を提案
3. **投票**: 提案されたお題に投票（1分間または過半数がスキップ）
4. **ディベート**: 交互に主張を入力、ChatGPTが評価
5. **勝敗決定**: 相手のライフを0にしたチームの勝利

## 注意事項

### APIキーの共有について
- **重要**: ルームを作成した人のAPIキーが全プレイヤーで共有されます
- 信頼できる友人とのみプレイしてください
- ゲーム後はOpenAIダッシュボードで使用状況を確認することを推奨
- 心配な場合は、一時的なAPIキーを作成して使用してください

### その他の制限
- Firebaseの無料枠は同時接続100まで
- テストモードのセキュリティルールは30日で期限切れになります

## トラブルシューティング

### ルームに参加できない
- ルームコードが正しいか確認（大文字小文字は区別されません）
- Firebaseの設定が正しいか確認

### ChatGPTの評価が動作しない
- OpenAI APIキーが有効か確認
- APIキーに利用可能なクレジットがあるか確認

### リアルタイム同期が動作しない
- Firebaseの設定が正しいか確認
- ブラウザのコンソールでエラーを確認