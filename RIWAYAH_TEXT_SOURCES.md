# Quran text editions and riwayah handling

Quran Studio must never display Hafs Arabic text while presenting a different riwayah as if the text matched.

## Verified digital text editions currently connected

The app requests the selected edition from the quran-text service at `https://text.quran.ws/download`. Its seven editions are built from packages identified by that project as King Fahd Complex for the Printing of the Holy Quran (KFGQPC) releases:

- Hafs
- Shu'bah
- Warsh
- Qalun
- Al-Duri
- Al-Susi
- Al-Bazzi

The request keeps the edition's printed Uthmani text and the source's waqf, sajdah and division marks. Each edition uses its matching KFGQPC Uthmani font from the same service. The text service also provides the correspondence between each edition's ayah numbering and Hafs numbering; the app uses that mapping to attach the English translation. A single non-Hafs ayah may correspond to more than one Hafs ayah.

The quran-text project records package names and SHA-256 hashes, but its own issue history says the original download URLs for the seven primary packages were not retained. That means the dataset has package-level traceability, but those exact files cannot all be independently re-fetched from recorded URLs. The project's limitations also call for review by qualified qira'at specialists against printed Mushafs. The app must not describe this as a completed scholarly audit.\n\nThe service documentation explains that ayah counts and boundaries differ between riwayat. Never use the selected Surah's Hafs verse count as the numbering for another edition.

## Khalaf ʿan Hamzah and other editions without a verified digital text

Khalaf ʿan Hamzah is not one of the seven digital editions supplied by quran-text. The app therefore does not invent a text or substitute Hafs. In the reader, it links to a 604-page scanned Khalaf Mushaf hosted by Wikimedia Commons and can still offer timed audio with verse-number placeholders when the recitation provider supplies usable ayah timings. The scan is an external reference, not an app-authored or officially endorsed edition, and it is not synchronised page-by-page with the audio.

Other unsupported riwayat are handled the same way: no Hafs substitution. A matching printed Mushaf is required until a source-backed digital text edition is available. Quran Studio blocks text-based video generation for those unsupported editions rather than producing a video with mismatched Arabic. The Listen reader can still play timed audio when available and shows verse-number placeholders beside the printed Mushaf reference.

## Waqf and saktah

The seven digital editions preserve the marks included in their source text. The app does not reinterpret those marks as a universal stop/continue rule.

Saktah is not the same as an ordinary waqf: it is a brief pause without taking a breath. Its application can depend on the riwayah and the specific transmission route (ṭarīq). Do not add saktah markers by copying Hafs locations or by inferring them from a reciter's name. Route-specific saktah annotations require a specialist-checked source and must be matched to the selected transmission route.

## Correctness and review

The quran-text project records source packages and file hashes, but its own limitations document says the dataset still requires review by qualified qira'at specialists against printed Mushafs before use where correctness of the sacred text matters. Treat the digital editions as source-backed text, not as a substitute for scholarly verification.

## Sources

- quran-text project and its seven-edition description: https://github.com/quran-ws/quran-text\n- quran-text source-origin discussion (primary package URLs not retained): https://github.com/quran-ws/quran-text/issues/38
- Download API and edition/mark options: https://text.quran.ws/
- quran-text limitations and specialist-review warning: https://github.com/quran-ws/quran-text/blob/main/docs/limitations.md
- Khalaf ʿan Hamzah scan and file history: https://commons.wikimedia.org/wiki/File:%D8%A7%D9%84%D9%85%D8%B5%D8%AD%D9%81_%D8%A8%D8%B1%D9%88%D8%A7%D9%8A%D8%A9_%D8%AE%D9%84%D9%81_%D8%B9%D9%86_%D8%AD%D9%85%D8%B2%D8%A9.pdf
- Direct scan: https://upload.wikimedia.org/wikipedia/commons/d/d9/%D8%A7%D9%84%D9%85%D8%B5%D8%AD%D9%81_%D8%A8%D8%B1%D9%88%D8%A7%D9%8A%D8%A9_%D8%AE%D9%84%D9%81_%D8%B9%D9%86_%D8%AD%D9%85%D8%B2%D8%A9.pdf

## Printed Mushaf pages

Mushaf View uses page and line breaks from the King Fahd Complex (KFGQPC) releases.

- Warsh, Qalun, Shu'bah, Al-Duri, Al-Susi, Al-Bazzi (`mushaf/*.json`, `fonts/mushaf-*.ttf`): from https://github.com/namat4131-lgtm/tarjuman-riwayat (commit c5459f0), which extracts them from https://qurancomplex.gov.sa/fonts/. Text is unchanged; fonts are byte-for-byte copies. The font licence allows free use and distribution and forbids selling or modifying them.
- Hafs (`mushaf-layout.json`, page fonts): from https://github.com/zonetecde/mushaf-layout.
