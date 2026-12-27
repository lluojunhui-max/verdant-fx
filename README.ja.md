# Verdant FX · 花境対決のエフェクト制作ノート

氷の盾にヒビを入れてみたら、最初は表面に線を引いただけに見えました。そこで氷を68枚のパーツに分け、実際に当たった場所からヒビが広がるようにしました。4発目で砕ける瞬間を、水や光の盾と見比べてみてください。

**[ブラウザで試す](https://lluojunhui-max.github.io/verdant-fx/?lang=ja)** · **[スキル5つをまとめて入手](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-skills.zip)** · [English](README.md) · [中文说明](README.zh-CN.md) · [オフライン版](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/docs/index.html) · [20秒の制作動画を見る](https://x.com/MRLUOLUO2/status/2137262231943520695)

[![同じ4発を水、光、氷の盾に当てたときの違い](docs/shields.webp)](https://lluojunhui-max.github.io/verdant-fx/?lang=ja)

## まずは4発目をスローで

1. デモの **4連撃** を選び、再生位置を **3.72秒** に合わせます。最初の3発が当たった状態のまま、水・光・氷を切り替えられます。
2. 速度を **0.25×** にして再生します。**4.33秒** ごろの最後の着弾点から、氷が割れる様子を追ってみてください。
3. 盾の表面をタップすると、すべての弾が同じ場所に当たります。盾の外をタップすると元に戻ります。**氷晶の嵐** は4発ずつの一斉射撃を4回行います。

## 必要なものだけ使う

| ガイド | サンプルでわかること | 入手 |
| --- | --- | --- |
| [水・光・氷の盾](skills/verdant-battle-fx/SKILL.md) | 着弾点を記録し、波紋や光の粒、氷のヒビを重ねる。最後の一撃で一度だけ壊す | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-battle-fx.zip) |
| [氷の一斉射撃](skills/verdant-salvos/SKILL.md) | 4発を同時に放ち、着弾を少しずつずらす。処理が重いフレームでも16発の合計ダメージを保つ | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-salvos.zip) |
| [氷の領域](skills/verdant-frost-field/SKILL.md) | 敵側だけを凍らせる。凍結時には内側へ、砕ける瞬間には外側へ波を送る | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-frost-field.zip) |
| [ステージの切り替え](skills/verdant-stage-blend/SKILL.md) | 黒い太陽が消えたとき、まだ有効な氷のステージに戻す | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-stage-blend.zip) |
| [詠唱と被弾モーション](skills/verdant-cast-motion/SKILL.md) | 袖の動きに時間差を付け、着弾に合わせて体を沈ませてから戻す | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-cast-motion.zip) |

ZIPを解凍し、使いたい `verdant-*` フォルダをそのままエージェントのスキル用ディレクトリに置きます。Codexなら、プロジェクト内の `.agents/skills/verdant-salvos/SKILL.md` が一例です。スキルを組み合わせたいときは、次のように頼めます。

> $verdant-salvos で攻撃を4発ずつ4回に分けて、合計ダメージはそのままにして。$verdant-battle-fx で氷の盾にヒビを残し、最後の着弾点から砕けるようにして。

デモはWebGL 2対応のブラウザで動きます。盾と一斉射撃は3Dで確認できます。残りの3つは領域の強さ、照明の比率、関節の姿勢を数値で返すので、使っているエンジンに合わせて描画処理につないでください。デモの右上で日本語・英語・中国語を切り替えられます。

## コードだけ試す

リポジトリのルートで次のコマンドを実行します。Node.js 22以上があれば、サンプルの実行に追加パッケージは不要です。

```sh
node skills/verdant-battle-fx/scripts/check-trace.mjs skills/verdant-battle-fx/references/storm.json
node skills/verdant-salvos/scripts/example.mjs
node skills/verdant-frost-field/scripts/example.mjs
node skills/verdant-stage-blend/scripts/example.mjs
node skills/verdant-cast-motion/scripts/example.mjs
```

デモを改造する場合は `npm ci`、`npm test`、`npm run build` の順に実行します。完成した `docs/index.html` は単体で開けます。ゲーム本編のモデル、背景素材、楽曲、対戦サーバーは含まれていません。

役に立ったら、Starをもらえるとうれしいです。コードとガイドは[MITライセンス](LICENSE)で公開しています。[Three.jsのライセンス](THIRD_PARTY_LICENSES.txt)も同梱しています。
