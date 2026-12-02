import { buildQuiz, splitParts } from './quiz.mjs';

const app = document.querySelector('#app');

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

function button(label, action, className = 'primary') {
  const node = el('button', { type: 'button', class: className }, label);
  node.addEventListener('click', action);
  return node;
}

function show(...children) {
  app.replaceChildren(...children);
  window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
}

function heading(title, subtitle, back, label) {
  return el('div', { class: 'section-heading' },
    button('← ' + label, back, 'back'),
    el('h1', {}, title),
    el('p', {}, subtitle));
}

async function load(url, format) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url + ' · HTTP ' + response.status);
  return response[format]();
}

const normalize = text => text.trim().toLowerCase();
const turkish = text => text.trim().toLocaleLowerCase('tr');

function start(words) {
  const pool = words.filter(entry => entry.definition);
  const unitNames = [...new Set(pool.map(entry => entry.unit || 'Kişilik ve tutum'))];
  const unitList = unitNames.map(name => {
    const entries = pool.filter(entry => (entry.unit || 'Kişilik ve tutum') === name);
    return { name, entries, parts: splitParts(entries) };
  });
  const previousFirst = new Map();
  let current = 0;
  let parts = unitList[0]?.parts ?? [];
  const unitTitle = () => 'Ünite ' + (current + 1);
  let query = '';

  function home() {
    show(el('section', { class: 'hero' },
      el('div', { class: 'hero-copy' },
        el('h1', {}, 'Kelime', el('br'), el('em', {}, 'defterim.')),
        el('p', {}, 'İngilizce kelimelerini keşfet, anlamlarını hatırla ve kısa Vocab quizleriyle pekiştir.'),
        button(el('span', {}, 'Los geht’s', el('span', { class: 'arrow-mark', 'aria-hidden': 'true' })), menu, 'primary start')),
      el('div', { class: 'hero-art', 'aria-hidden': 'true' },
        el('div', { class: 'sheet sheet-back' }),
        el('div', { class: 'sheet sheet-front' },
          el('span', { class: 'sheet-caption' }, 'THE ENGLISH NOTEBOOK'),
          el('span', { class: 'specimen' }, 'Aa'),
          el('span', { class: 'sheet-footer' }, 'WORDROOM', el('span', {}, '✦'))))));
  }

  function tile(icon, title, description, action, color) {
    const card = button(el('span', { class: 'tile-inner' },
      el('span', { class: 'tile-icon', 'aria-hidden': 'true' }, icon),
      el('strong', {}, title),
      el('span', {}, description),
      el('span', { class: 'arrow arrow-mark', 'aria-hidden': 'true' })), action, 'tile ' + color);
    return card;
  }

  function menu() {
    show(heading('Bugün ne çalışalım?', 'Kelime defterine göz at veya bir quiz çöz.', home, 'Başlangıç'),
      el('div', { class: 'tiles' },
        tile('Aa', 'Sözlük', 'Kelimeleri ara ve ayrıntılarını gör.', dictionary, 'mint'),
        tile('✦', 'Üniteler ve Vocab', 'Üniteyi aç ve kısa bir quiz çöz.', units, 'peach')));
  }

  function wordRows(entries, onOpen) {
    return el('ul', { class: 'rows' }, ...entries.map(entry => {
      const summary = el('span', {},
        el('strong', { lang: 'en' }, entry.word),
        el('span', {}, entry.translation || 'İçerik henüz eklenmedi'));
      return el('li', {}, button(summary, () => onOpen(entry), 'row'));
    }));
  }

  function dictionary() {
    const input = el('input', { type: 'search', id: 'word-search', placeholder: 'Örn. timid', autocomplete: 'off' });
    const results = el('div');
    const count = el('p', { class: 'result-count', role: 'status' });
    input.value = query;

    function update() {
      query = input.value;
      const found = words.filter(entry => normalize(entry.word).includes(normalize(query))
        || turkish(entry.translation || '').includes(turkish(query)));
      count.textContent = found.length + ' kelime';
      results.replaceChildren(found.length ? wordRows(found, entry => detail(entry, dictionary, 'Sözlük'))
        : el('p', {}, 'Eşleşen kelime bulunamadı.'));
    }

    input.addEventListener('input', update);
    update();
    show(heading('Sözlük', 'Kelimelerini İngilizce veya Türkçe ara.', menu, 'Seçimler'),
      el('div', { class: 'search' }, el('label', { for: input.id }, 'Kelime ara'), input),
      count, results);
  }

  function example(title, items, fallback) {
    const quotes = [].concat(items ?? []);
    return el('section', { class: 'example' },
      el('h3', {}, title),
      ...(quotes.length ? quotes.map(item => el('div', { class: 'example-item' },
        el('blockquote', { lang: 'en' }, '“' + item.quote + '”'),
        el('p', {}, item.translation),
        ...(item.url ? [el('a', { href: item.url, target: '_blank', rel: 'noopener noreferrer' }, item.source)]
          : item.source ? [el('cite', {}, item.source)] : [])))
        : [el('p', {}, fallback)]));
  }

  function chips(words) {
    return el('ul', { class: 'chips', lang: 'en' }, ...words.map(word => el('li', {}, word)));
  }

  function detail(entry, back, backLabel) {
    const { word, ipa, definition, translation, synonyms, synonymGroups, antonyms, antonymGroups,
      grammar, forms, collocations, examples, literature, lyrics, sourceNote } = entry;
    const kinds = { adjective: 'sıfat', noun: 'isim', verb: 'fiil', adverb: 'zarf', phrase: 'kalıp', idiom: 'deyim' };
    const label = [kinds[entry.kind] || entry.kind, ipa].filter(Boolean).join(' · ');
    const top = heading(el('span', { lang: 'en' }, word), definition ? label : 'İçerik henüz eklenmedi.', back, backLabel);
    if (!definition) {
      show(top);
      return;
    }
    const groups = list => list.map(group => el('div', { class: 'synonym-group' },
      el('h3', {}, group.label), chips(group.words), el('p', {}, group.note)));
    const closeWords = synonymGroups ? groups(synonymGroups) : [chips(synonyms)];
    const opposites = antonymGroups ? groups(antonymGroups) : [chips(antonyms)];

    show(top, el('article', { class: 'entry' },
      el('p', { class: 'translation' }, translation),
      el('p', { class: 'definition', lang: 'en' }, definition),
      ...(grammar ? [el('p', { class: 'grammar' }, 'Dereceleme: ', el('span', { lang: 'en' }, grammar))] : []),
      ...(forms?.length ? [el('section', { class: 'forms' },
        el('h2', {}, 'Türetilmiş kelimeler'),
        el('dl', {}, ...forms.map(form => el('div', {},
          el('dt', {}, el('strong', { lang: 'en' }, form.word), ' ',
            el('span', {}, [form.kind, form.ipa].filter(Boolean).join(' · '))),
          el('dd', {}, form.translation,
            ...(form.example ? [el('q', { lang: 'en' }, form.example.quote),
              ...(form.example.translation ? [el('span', {}, form.example.translation)] : [])] : []))))))] : []),
      el('div', { class: 'relations' + (synonymGroups || antonymGroups ? ' grouped' : '') },
        el('section', {}, el('h2', {}, 'Eş anlamlılar'), ...closeWords),
        el('section', {}, el('h2', {}, 'Zıt anlamlılar'), ...opposites)),
      ...(collocations?.length ? [el('section', { class: 'collocations' },
        el('h2', {}, 'Kalıplar · Collocations'),
        el('dl', {}, ...collocations.map(({ phrase, translation }) => el('div', {},
          el('dt', { lang: 'en' }, phrase), el('dd', {}, translation)))))] : []),
      el('h2', {}, 'Kullanım örnekleri'),
      ...(examples?.length ? [example('Öğrenme cümleleri', examples)] : []),
      example('Edebî kullanım', literature, 'Edebî örnek eklenmedi.'),
      example('Şarkı sözleri', lyrics, 'Henüz şarkı sözü örneği eklenmedi.'),
      el('p', { class: 'source-note' }, sourceNote || 'Kaynak notu eklenmedi.')));
  }

  function units() {
    show(heading('Üniteler ve Vocab', 'Bir ünite seç ve alıştırmaya başla.', menu, 'Seçimler'),
      el('ul', { class: 'rows' }, ...unitList.map((item, i) => el('li', {},
        button(el('span', {}, el('strong', {}, 'Ünite ' + (i + 1) + ' · ' + item.name),
          el('span', {}, item.entries.length + ' kelime')), () => {
          current = i;
          parts = item.parts;
          unit();
        }, 'row feature')))));
  }

  function unit() {
    show(heading(unitTitle(), unitList[current].name, units, 'Üniteler ve Vocab'),
      el('h2', {}, 'Vocab'),
      parts.length ? el('ul', { class: 'rows' }, ...parts.map((part, i) =>
        el('li', {}, button(el('span', {}, el('strong', {}, 'Bölüm ' + (i + 1)),
          el('span', {}, part.length + ' kelime · ' + part.slice(0, 4).map(entry => entry.word).join(', '))),
        () => partScreen(i), 'row')))) : el('p', {}, 'Quiz için içerikli kelime bulunamadı.'));
  }

  function partScreen(index) {
    const part = parts[index];
    show(heading('Vocab · Bölüm ' + (index + 1), part.length + ' kelime', unit, unitTitle()),
      wordRows(part, entry => detail(entry, () => partScreen(index), 'Vocab')),
      button('Quizi başlat', () => runQuiz(index)));
  }

  function runQuiz(partIndex) {
    const key = current + ':' + partIndex;
    const questions = buildQuiz(parts[partIndex], pool, previousFirst.get(key));
    previousFirst.set(key, questions[0].entry.word);
    let position = 0;
    let correct = 0;
    const missed = [];

    function displayQuestion() {
      const { entry, answer, options, prompt, toEnglish } = questions[position];
      const finalQuestion = position === questions.length - 1;
      const feedback = el('p', { role: 'status', class: 'feedback', tabindex: '-1' });
      const next = button(finalQuestion ? 'Sonucu gör' : 'Sonraki soru', () => {
        position++;
        if (finalQuestion) result();
        else displayQuestion();
      });
      next.hidden = true;
      const answerArea = el('div', { class: 'options' });

      function grade(value) {
        const right = normalize(value) === normalize(answer);
        if (right) correct++;
        else missed.push(entry);
        for (const control of answerArea.querySelectorAll('button, input')) control.disabled = true;
        feedback.textContent = right ? 'Doğru!' : 'Doğru cevap: ' + answer;
        feedback.classList.add(right ? 'correct' : 'incorrect');
        next.hidden = false;
        feedback.focus();
      }

      if (options.length > 1) {
        answerArea.append(...options.map(option => button(option, () => grade(option), 'answer')));
      } else {
        const input = el('input', { required: '', autocomplete: 'off', 'aria-label': 'İngilizce cevap' });
        const form = el('form', {}, input, el('button', { type: 'submit', class: 'answer' }, 'Kontrol et'));
        form.addEventListener('submit', event => {
          event.preventDefault();
          grade(input.value);
        });
        answerArea.append(form);
      }
      show(heading('Vocab Quiz', 'Soru ' + (position + 1) + ' / ' + questions.length, () => partScreen(partIndex), 'Vocab'),
        el('section', { class: 'quiz-panel' },
          el('progress', { value: position + 1, max: questions.length, 'aria-label': 'Quiz ilerlemesi' }),
          el('p', {}, toEnglish ? 'İngilizce karşılığı hangisi?' : 'Türkçe karşılığı hangisi?'),
          el('h2', { class: 'prompt', lang: toEnglish ? 'tr' : 'en' }, prompt),
          answerArea, feedback, next));
    }

    function result() {
      show(heading('Quiz tamamlandı', correct + ' / ' + questions.length + ' doğru', () => partScreen(partIndex), 'Vocab'),
        ...(missed.length ? [el('h2', {}, 'Tekrar edilecek kelimeler'),
          wordRows(missed, entry => detail(entry, result, 'Quiz sonucu'))] : []),
        button('Tekrar çöz', () => runQuiz(partIndex)));
    }

    displayQuestion();
  }

  home();
}

try {
  const [list, content] = await Promise.all([load('./data/words.txt', 'text'), load('./data/entries.json', 'json')]);
  const words = [...new Set(list.split(/\r?\n/).map(normalize).filter(Boolean))];
  start(words.map(word => ({ ...(Object.hasOwn(content, word) ? content[word] : {}), word })));
} catch (error) {
  console.error(error);
  show(el('h1', {}, 'Kelime listesi yüklenemedi'),
    el('p', {}, 'Uygulamayı bir HTTP sunucusu üzerinden açıp tekrar deneyin.'));
}
