# Wordroom

Kişisel İngilizce kelime defteri. Sözlükte kelimeleri İngilizce veya Türkçe arayabilir, ayrıntılarını inceleyebilir ve Vocab quizleriyle çalışabilirsiniz.

## Bilgisayarınızda çalıştırın

GitHub Desktop'ta bu deponun `main` dalını seçin, **Fetch origin** ve ardından **Pull origin** düğmelerine tıklayın. **Repository → Show in Explorer** ile proje klasörünü açın.

Python 3 kuruluysa, klasörün içinden bir terminal açıp çalıştırın:

```powershell
py -3 -m http.server 3000 --bind 127.0.0.1
```

Windows'ta `py` bulunamazsa ve Python terminalde kullanılabiliyorsa `python -m http.server 3000 --bind 127.0.0.1` komutunu deneyin. macOS ve Linux'ta `python3` kullanın.

Tarayıcıda [http://127.0.0.1:3000/](http://127.0.0.1:3000/) adresini açın. **Los geht’s** düğmesi Sözlük ve Üniteler ve Vocab seçeneklerini açar. Sunucuyu durdurmak için terminalde **Ctrl+C** tuşlarına basın.

## Kelime ekleyin

- [data/words.txt](data/words.txt) dosyasına her satıra bir İngilizce kelime ekleyin. Başlangıç listesi `timid`, `reluctant` ve `reckless` kelimelerini içerir.
- [data/entries.json](data/entries.json) dosyasına mevcut bir kaydı örnek alarak kelimenin tanımını, Türkçe karşılığını ve diğer alanlarını ekleyin. İçeriği tamamlanan kelimeler Vocab'e de dahil olur.
- Dosyaları kaydettikten sonra tarayıcı sayfasını yenileyin.

Vocab, içerikli kelimeleri en fazla 15 kelimelik bölümlere ayırır. Her quiz seçilen bölümdeki her kelimeyi bir kez sorar.

## Kaynaklar

- **Tanım, telaffuz, türetilmiş kelimeler, eş ve zıt anlamlılar:** Merriam-Webster Learner's Dictionary ve Thesaurus API'si.
- **Kalıplar (collocations):** Datamuse.
- **Edebî alıntılar:** Project Gutenberg.
- **Şarkı sözleri:** Kelimenin geçtiği şarkılar Genius API ile bulunur, satır LRCLIB'den doğrulanır. Uygulamada şarkının tamamı değil, yalnızca ilgili satır ve kaynağı gösterilir.

Her kelimenin hangi kaynaklardan derlendiği, kelime sayfasının altındaki notta yazar.

## Yayın

Site Cloudflare Workers üzerinde yayınlanır. `main` dalına yapılan her push, Cloudflare Workers Builds tarafından otomatik olarak `npx wrangler deploy` ile yayına alınır; ayrı bir build adımı yoktur. Hangi dosyaların yayına girmeyeceği `.assetsignore` dosyasında yazar.
