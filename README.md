# ChessLens ♟️

**[جرّب الموقع لايف من هنا](https://shehab1-coding.github.io/chesslens/)** | **[Try it live](https://shehab1-coding.github.io/chesslens/)**

موقع بيحلّل ماتشات الشطرنج بتاعتك زي chess.com بالظبط — بس مجاني، مفتوح المصدر، وبالعربي. اسحب ماتشاتك من chess.com أو الصق PGN، والموقع يحلّل كل نقلة بـ **Stockfish 19** شغال جوه المتصفح نفسه.

A free, open-source chess game analyzer, chess.com-style, in Arabic. Import your games, and every move gets graded by **Stockfish 19** running entirely inside your browser.

---

## لقطات | Screenshots

| الصفحة الرئيسية | التحليل | الموبايل |
|---|---|---|
| ![الصفحة الرئيسية](docs/home.png) | ![التحليل](docs/analysis.png) | ![الموبايل](docs/mobile.png) |

## المميزات

- **استيراد سهل:** اسحب ماتشاتك من chess.com باليوزرنيم، أو الصق أي PGN
- **تحليل حقيقي:** Stockfish 19 (NNUE) بيشتغل WebAssembly جوه المتصفح، ومعاه تقييم Lichess السحابي للأوضاع المتعروفة
- **تصنيف كل نقلة زي chess.com:** عبقرية ‼️ · أفضل نقلة ★ · ممتازة · كويسة · عدم دقة · خطأ · غلطة فادحة — والعلامة بتظهر على القطعة نفسها
- **كشف التضحيات العبقرية:** النقلة اللي تضحي فيها بقطعة وهي أحسن نقلة بتطلع ‼️، حتى لو بتكمل مات إجباري
- **كوتش "ستوك فش المصري":** تعليق بالعامية المصرية على كل نقلة، بيمدح صح وبياخد عليك صح — مفيش مجاملات
- **الخط الأفضل:** دوس على أي نقلة غلط وهتشوف المحرك كان بيقترح إيه
- **شريط تقييم + رسم بياني** لشكل الماتش، ونسبة دقة لكل لاعب
- **رقعة حرة:** اسحب القطع والعب من أي وضع توصله — بالماوس أو بالصباع
- **موبايل أولاً:** كل حاجة شغالة باللمس، والرقعة بتتقلب على حسب لونك
- **مفيش سيرفر خالص:** كله HTML/CSS/JS، مستضاف على GitHub Pages

## طريقة الاستخدام

1. افتح [الموقع](https://shehab1-coding.github.io/chesslens/)
2. اكتب يوزرنيم chess.com بتاعك واختار ماتش، أو الصق PGN
3. دوس **"حلل الماتش"** واستنى ثواني
4. تنقّل بين النقلات بالأسهم أو الكيبورد، ودوس على أي نقلة تشوف تفاصيلها

## التقنيات

| الجزء | التقنية |
|---|---|
| المحرك | Stockfish 19 lite (NNUE) — WebAssembly + Web Worker، عمق 20 مع إعادة تدقيق النقلات الحرجة بعمق أعلى |
| التقييم السحابي | Lichess cloud-eval API للأوضاع المشهورة |
| قواعد الشطرنج | chess.js |
| الواجهة | HTML/CSS/JS خالص من غير أي framework |
| الاستضافة | GitHub Pages — مفيش باك إند نهائي |

---

## English

**ChessLens** analyzes your chess games the way chess.com does — free, open source, and in Arabic (with a fully English-friendly UI underneath).

- Import games from chess.com (username or link) or paste any PGN
- **Stockfish 19 (NNUE)** runs as WebAssembly in your browser via a Web Worker — no server, nothing leaves your machine
- Lichess cloud eval for well-known positions, local engine for everything else
- chess.com-style move classifications (‼️ brilliant, ★ best, excellent, good, inaccuracy, mistake, blunder) with on-board badges
- Sound-sacrifice detection: engine-best sacrifices are brilliant, even when they force mate
- An Egyptian-Arabic coach ("ستوك فش المصري") comments on every move and shows the best line
- Eval bar, game-shape graph, and per-player accuracy
- Free-play board with drag-and-drop (mouse + touch) from any position
- 100% static site: HTML/CSS/JS on GitHub Pages

Built by [shehab1-coding](https://github.com/shehab1-coding) as a software-engineering course project.
