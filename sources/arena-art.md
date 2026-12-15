# 横画面版の素材記録

## 舞台

格納庫の床に赤と水色の照明が反射する場面と、中央のシャッターを上げた場面をこのアプリ用に画像生成で制作。人物、ロゴ、文字を背景に混ぜず、プレイヤーの位置が変わっても同じ場所に見えるようにしました。既存作品の映像フレームは含みません。アイコン用の原画は `arena-icon.webp`、ホーム画面用の各サイズは `scripts/create-icons.mjs` で出力します。

- 開く前は `public/assets/arena/garage.webp`
- 発表後は `public/assets/arena/tunnel.webp`
- 最初の格納庫とアイコンの正確な生成パラメータは未確認です
- 既存ファイターの出典と照合用ハッシュは [fighter-assets.json](fighter-assets.json) にあります。画像ファイルはそのままです。動きのための顔・重心と関節位置は [framing.ts](../src/data/framing.ts) と [appeals.ts](../src/services/appeals.ts) を参照してください

### 扉を開く場面に使用した指示の原文

```text
Use case: precise-object-edit. Production environment art for an original fighting tournament companion app. Image 1 is the exact edit target. Maintain the exact same camera position, framing, aspect ratio, three garage doors, pipelines, graffiti, red left light and ice blue right lamp and wet reflections, walls, lines and perspective. Only open the narrow CENTER shutter by lifting its metal slats up into the top of the door. Through this central opening at x=38–63 percent y=28–65 percent we now see a deep gritty underground walkout tunnel that leads into an epic sports arena at night. Blue white stadium floodlights behind drifting smoke appear far into the tunnel producing a thin shaft of neutral cool white light, wet shimmering reflections. Keep the shadow and black rim at edges of the center opening. Rows of thin pipes, steel supports and small rectangular lights receding in perspective into the distance, red accents on left and cool on right. Light from the opening spills a little on the centre ground through low stage haze, with a natural textured vertical streak of cool reflected floodlight down the central wet floor. Fine-grained atmospheric amplified realism at eye level. No humans, no creatures, no characters, no text, no numbers, no logos, no symbols, no UI, no writing, no vignetting, no borders. Do not repaint the lateral doors, preserve the original scene exactly.
```

## 決定画面の絵と文字

クラウド・リュウ・ベヨネッタの3体は利用者が共有した集合絵と抽選画面のスクリーンショットを資料にチャット内の画像生成で新たに制作しました。Higgsfieldから取得したものではありません。提供された画面そのものはリポジトリに含めていません。

各ファイターに9コマの動き・決め絵・文字を用意しました。画像は `public/assets/arena/appeals` にWebPで収録しています。専用の光は `src/services/cutIn.ts` で描きます。入場の背景は墨・波・森・雷・月食・花・ネオンの7種類です。

- [Road Rage](https://github.com/google/fonts/tree/main/ofl/roadrage) のSIL Open Font Licenseを `public/fonts/OFL-Road-Rage.txt` に収録しています。
- [ベヨネッタ2のデザイン解説](https://www.platinumgames.co.jp/dev-bayonetta2/article/241)と[制作工程の解説](https://www.platinumgames.co.jp/magazine/detail/?id=4_500)を動きの区切りと視線の検討に使いました。

## 音

[Stable Audio 3](https://huggingface.co/spaces/stabilityai/stable-audio-3) のSmall SFXで効果音の原音を生成。Powered by Stability AI。入力と原音は `sources/sfx/` の各JSONとWAVです。歓声、衝撃音、空気の通過音を重ね、別途合成した打音や低音とともに編集しました。公式ゲームから取り出した音声はありません。

- `python3 scripts/compose-sounds.py` で14種類の効果音を書き出します。
- `python3 scripts/compose-arena.py` でメニューBGM「Orbit Line」を作ります。ニ短調、136 BPM、32小節、約56.47秒です。
- 再制作にはNumPy、SciPy、FFmpegを使います。ゲームのビルドと利用時にはこれらを必要としません。

BGMと効果音を別に制御し、発表中はBGMを抑えます。タップ時にオーディオを準備し、再生期限を過ぎた効果音は破棄します。
