# ChessLens ♟️

**[جرّب الموقع لايف من هنا](https://shehab1-coding.github.io/chesslens/)** | **[Try it live](https://shehab1-coding.github.io/chesslens/)**

موقع بيحلّل ماتشات الشطرنج بتاعتك زي chess.com بالظبط — بس مجاني، مفتوح المصدر، وبالعربي. هات ماتشاتك من chess.com أو الصق PGN، والموقع يحلّل كل نقلة بـ **Stockfish 19** شغال جوه المتصفح نفسه.

A free, open-source chess game analyzer, chess.com-style, in Arabic. Import your games, and every move gets graded by **Stockfish 19** running entirely inside your browser.

---

## المشروع | The project

مشروع مادة هندسة البرمجيات.

| الاسم | رقم الطالب |
|---|---|
| شهاب محمود السيد | 4241628 |
| احمد طارق احمد | 4241458 |
| فهد بكر بخيت | 4241646 |
| عمر علي مهدي | 4241460 |
| ابرام نادي كرم | 4241651 |
| اشرف ناجي قيصر | 4241636 |

**إشراف:** د. صفاء صبحي — **المعيدة:** رحاب أحمد

## لينكات المشروع | Project links

- **الموقع:** https://shehab1-coding.github.io/chesslens/
- **Jira (تقسيم التاسكات على التيم):** https://chesslens-team.atlassian.net
- **Lucidchart (الديجرامز):** https://lucid.app/lucidchart/dfeecac4-6cc1-495e-a1d1-5b4240c9d790/edit

---

## لقطات | Screenshots

| الصفحة الرئيسية | التحليل | الموبايل |
|---|---|---|
| ![الصفحة الرئيسية](docs/home.png) | ![التحليل](docs/analysis.png) | ![الموبايل](docs/mobile.png) |

## المميزات

- **استيراد سهل:** هات آخر ماتشاتك من chess.com أو Lichess باليوزرنيم، أو الصق أي PGN
- **تحليل حقيقي:** Stockfish 19 (NNUE) بيشتغل WebAssembly جوه المتصفح، ومعاه تقييم Lichess السحابي للأوضاع المتعروفة
- **تصنيف كل نقلة زي chess.com:** عبقرية ‼️ · أفضل نقلة ★ · ممتازة · كويسة · عدم دقة · خطأ · غلطة فادحة — والعلامة بتظهر على القطعة نفسها
- **كشف التضحيات العبقرية:** النقلة اللي تضحي فيها بقطعة وهي أحسن نقلة بتطلع ‼️، حتى لو بتكمل مات إجباري
- **كوتش "ستوك فش المصري":** تعليق بالعامية المصرية على كل نقلة، بيمدح صح وبياخد عليك صح — مفيش مجاملات
- **الخط الأفضل:** دوس على أي نقلة غلط وهتشوف المحرك كان بيقترح إيه
- **شريط تقييم + رسم بياني** لشكل الماتش، ونسبة دقة لكل لاعب
- **رقعة حرة:** اسحب القطع والعب من أي وضع توصله — بالماوس أو بالصباع
- **موبايل أولاً:** كل حاجة شغالة باللمس، والرقعة بتتقلب على حسب لونك
- **مفيش باك إند:** كله HTML/CSS/JS، مستضاف على GitHub Pages

## طريقة الاستخدام

1. افتح [الموقع](https://shehab1-coding.github.io/chesslens/)
2. اكتب يوزرنيم chess.com بتاعك واختار ماتش، أو الصق PGN
3. دوس **"حلل الماتش"** واستنى ثواني
4. تنقّل بين النقلات بالأسهم أو الكيبورد، ودوس على أي نقلة تشوف تفاصيلها

## التشغيل محلياً | Run it locally

لازم يتقدّم من سيرفر، مش بالدبل كليك على الملف — لأن الملفات ES modules والمحرك بيشتغل Web Worker، والاتنين مش بيشتغلوا من `file://`.

```bash
npm run serve          # python3 -m http.server 8080
# بعدين افتح http://localhost:8080
```

روابط مفيدة للتجربة من غير ما تدور على ماتش:

- `game.html?demo=1` ماتش تجريبي (كش مات في ٤ نقلات)
- `game.html?demo=3` ماتش تجريبي فيه تضحية
- `game.html?free=1` رقعة حرة
- `game.html?demo=1&auto=1` يبدأ التحليل لوحده

## الاختبارات | Tests

```bash
npm test               # node --test، من غير أي dependencies
```

الاختبارات بتغطي منطق التصنيف نفسه في `js/analysis.js`: تصنيف النقلات (كل الدرجات + كشف المات + التضحية العبقرية)، حساب الدقة لكل لاعب، و`isLegalBest` اللي بيمنع عرض تقييم لو أحسن نقلة مش قانونية في الوضع ده. شغالة على Node 20 و22، وبتشتغل تلقائياً على كل push و pull request في GitHub Actions.

## هيكل المشروع | Structure

```
index.html            الصفحة الرئيسية (استيراد الماتشات)
game.html             صفحة التحليل والرقعة
css/style.css         كل التنسيقات
js/home.js            استيراد الماتشات: chess.com API و Lichess API و PGN
js/game.js            متحكم صفحة التحليل: تحميل الماتش وتشغيل خط التحليل
js/board.js           العرض والتفاعل: الرقعة، شريط التقييم، الرسم البياني، قايمة النقلات، السحب
js/analysis.js        منطق التصنيف والدقة (دوال خالصة، من غير DOM، ومتغطية باختبارات)
js/engine.js          التعامل مع Stockfish في Web Worker
js/coach.js           بنك جمل الكوتش
js/sound.js           أصوات النقلات
js/state.js           الحالة المشتركة والثوابت
lib/                  chess.js والمحرك (Stockfish) — ملفات جاهزة، مش كودنا
pieces/               صور القطع
tests/                اختبارات node --test
docs/diagrams/        رسومات المشروع (Use Case, Activity, Class, Architecture, Data model)
```

## التقنيات

| الجزء | التقنية |
|---|---|
| المحرك | Stockfish 19 lite (NNUE) — WebAssembly + Web Worker، عمق 20 مع إعادة تدقيق النقلات الحرجة بعمق أعلى |
| التقييم السحابي | Lichess cloud-eval API للأوضاع المشهورة |
| قواعد الشطرنج | chess.js |
| الواجهة | HTML/CSS/JS خالص من غير أي framework |
| الاستضافة | GitHub Pages — مفيش باك إند |

## حدود معروفة | Known limits

بنقولها بصراحة قبل ما حد يسأل:

- **مفيش سيرفر خاص بينا**، بس الموقع بينادي خدمتين عامتين: chess.com API (لماتشات اللاعب) و Lichess cloud-eval. لما الوضع يكون موجود في كاش Lichess، بيتبعت الوضع (FEN) نفسه لـ lichess.org. لو النداء ده اتقفل، التحليل بيكمل بالمحرك المحلي بس.
- **التحليل بياخد وقت:** نقلة بنقلة، وممكن توقف التحليل في النص بالزرار نفسه.
- **الاختبارات اتكتبت متأخر** في المشروع (كانت صفر قبل كده)، والبورد اتفتح يوم ١٥ ديسمبر لتوثيق الشغل اللي لسه ناقص — مش بأثر رجعي.
- **دقة اللاعبين** بتتحسب من فرق احتمال الفوز بين كل وضع واللي بعده، مش من مباراة كاملة زي chess.com بالحرف.

## الرخصة | License

المشروع مرخّص تحت **GNU GPL v3** — النص الكامل في [LICENSE](LICENSE). السبب إن المحرك المضمّن (Stockfish) نفسه GPLv3، فأي توزيع للموقع لازم يبقى بنفس الرخصة.

كل مكوّنات الطرف التالت ومصادرها (Stockfish، chess.js، صور القطع) مكتوبة بالتفصيل في [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

---

## English

**ChessLens** analyzes your chess games the way chess.com does — free, open source, and in Arabic (with a fully English-friendly UI underneath).

- Import games from chess.com or Lichess (username) or paste any PGN
- **Stockfish 19 (NNUE)** runs as WebAssembly in your browser via a Web Worker — no backend of ours, nothing to install
- Lichess cloud eval for well-known positions, local engine for everything else. A position that Lichess already has cached is sent to `lichess.org/api/cloud-eval`; block it and the local engine does the work alone
- chess.com-style move classifications (‼️ brilliant, ★ best, excellent, good, inaccuracy, mistake, blunder) with on-board badges
- Sound-sacrifice detection: engine-best sacrifices are brilliant, even when they force mate
- An Egyptian-Arabic coach ("ستوك فش المصري") comments on every move and shows the best line
- Eval bar, game-shape graph, and per-player accuracy
- Free-play board with drag-and-drop (mouse + touch) from any position
- 100% static site: HTML/CSS/JS on GitHub Pages

`npm test` runs the unit tests (Node 20/22, no dependencies). `npm run serve` serves the site locally — it must be served over HTTP, not opened as a file, because of ES modules and the Web Worker.

Licensed under **GPL-3.0** because the bundled Stockfish engine is GPLv3; see [LICENSE](LICENSE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Built by the team above as a software-engineering course project.
