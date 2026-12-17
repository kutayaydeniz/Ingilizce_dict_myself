import { buildQuiz, splitParts, shuffle } from './quiz.mjs';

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

function start(words, grammar, synonyms, lookalikes) {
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
        tile('✦', 'Üniteler ve Vocab', 'Üniteyi aç ve kısa bir quiz çöz.', units, 'peach'),
        tile('¶', 'Grammar', 'Takıldığın konuları oku ve alıştırma yap.', grammarList, 'sky'),
        tile('≈', 'Eş anlamlılar', 'Türkçe bir kelimeyi İngilizcede söylemenin yolları.', synonymList, 'lilac'),
        tile('≠', 'Benzer kelimeler', 'Birbirine benzeyen kelimeleri karıştırma.', lookalikeList, 'butter')));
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
      quizCard('Sözlük quizi', QUIZ_KEY, pool, dictionary, 'Sözlük'),
      el('div', { class: 'search' }, el('label', { for: input.id }, 'Kelime ara'), input),
      count, results);
  }

  // Cycle quiz: QUIZ_SIZE words at a time from a shuffled cycle; progress is kept per key on this device.
  const QUIZ_SIZE = 10;
  const QUIZ_KEY = 'wordroom.dictionaryQuiz';

  function quizState(key, names) {
    let state;
    try { state = JSON.parse(localStorage.getItem(key)); } catch { state = null; }
    if (!state || !Array.isArray(state.order)) state = { order: shuffle(names), position: 0, round: 1 };
    const known = new Set(names);
    const seen = state.order.slice(0, state.position).filter(word => known.has(word));
    const rest = state.order.slice(state.position).filter(word => known.has(word));
    const fresh = shuffle(names.filter(word => !state.order.includes(word)));
    return { order: [...seen, ...rest, ...fresh], position: seen.length, round: state.round || 1 };
  }

  function nextQuiz(state) {
    let { order, position, round } = state;
    if (position >= order.length) ({ order, position, round } = { order: shuffle(order), position: 0, round: round + 1 });
    const batch = order.slice(position, position + QUIZ_SIZE);
    position += batch.length;
    if (batch.length < QUIZ_SIZE && order.length > batch.length) {
      // Top up from a freshly shuffled next round, which starts with the extra words.
      const next = shuffle(order.filter(word => !batch.includes(word)));
      const extra = next.slice(0, QUIZ_SIZE - batch.length);
      batch.push(...extra);
      return { batch, after: { order: [...next, ...shuffle(batch.slice(0, batch.length - extra.length))], position: extra.length, round: round + 1 } };
    }
    return { batch, after: { order, position, round } };
  }

  function quizCard(title, key, entries, back, backLabel, play = cycleQuiz) {
    if (entries.length < 2) return '';
    const state = quizState(key, entries.map(entry => entry.word));
    const total = Math.ceil(state.order.length / QUIZ_SIZE);
    const done = state.position >= state.order.length;
    const number = done ? 1 : Math.floor(state.position / QUIZ_SIZE) + 1;
    return el('section', { class: 'dict-quiz' },
      el('div', {},
        el('h2', {}, title),
        el('p', { class: 'quiz-progress' }, 'Quiz ' + number + ' / ' + total + ' · Tur ' + (done ? state.round + 1 : state.round)
          + ' · ' + Math.min(QUIZ_SIZE, entries.length) + ' yeni kelime')),
      button('Quizi başlat', () => play(key, entries, back, backLabel)));
  }

  function cycleQuiz(key, entries, back, backLabel) {
    const { batch, after } = nextQuiz(quizState(key, entries.map(entry => entry.word)));
    const byWord = new Map(entries.map(entry => [entry.word, entry]));
    const chosen = batch.map(word => byWord.get(word));
    playQuiz(buildQuiz(chosen, entries), back, backLabel, 'Sıradaki quiz', () => cycleQuiz(key, entries, back, backLabel),
      () => localStorage.setItem(key, JSON.stringify(after)), ['Quizi tekrar et', () => repeatQuiz(key, entries, chosen, back, backLabel)]);
  }

  // Same words again, freshly shuffled; does not move the saved progress.
  function repeatQuiz(key, entries, chosen, back, backLabel) {
    playQuiz(buildQuiz(chosen, entries), back, backLabel, 'Sıradaki quiz', () => cycleQuiz(key, entries, back, backLabel),
      undefined, ['Quizi tekrar et', () => repeatQuiz(key, entries, chosen, back, backLabel)]);
  }


  // Eş anlamlılar quiz: the topic group and Turkish meaning are shown, the learner types the word (first letter given).
  function spellEntries(topic) {
    const seen = new Set();
    return topic.groups.flatMap(group => group.words.map(item => ({ word: item.word, label: group.label, hint: item.translation })))
      .filter(entry => !seen.has(entry.word) && seen.add(entry.word));
  }

  function spellCycle(key, entries, back, backLabel) {
    const { batch, after } = nextQuiz(quizState(key, entries.map(entry => entry.word)));
    const byWord = new Map(entries.map(entry => [entry.word, entry]));
    const chosen = batch.map(word => byWord.get(word));
    playSpell(shuffle(chosen), back, backLabel, () => spellCycle(key, entries, back, backLabel),
      () => localStorage.setItem(key, JSON.stringify(after)), ['Quizi tekrar et', () => spellRepeat(key, entries, chosen, back, backLabel)]);
  }

  function spellRepeat(key, entries, chosen, back, backLabel) {
    playSpell(shuffle(chosen), back, backLabel, () => spellCycle(key, entries, back, backLabel),
      undefined, ['Quizi tekrar et', () => spellRepeat(key, entries, chosen, back, backLabel)]);
  }

  function playSpell(questions, back, backLabel, again, onDone, extra) {
    let position = 0;
    let correct = 0;
    const missed = [];

    function displayQuestion() {
      const entry = questions[position];
      const finalQuestion = position === questions.length - 1;
      const feedback = el('p', { role: 'status', class: 'feedback', tabindex: '-1' });
      const next = button(finalQuestion ? 'Sonucu gör' : 'Sonraki soru', () => {
        position++;
        if (finalQuestion) {
          onDone?.();
          result();
        }
        else displayQuestion();
      });
      next.hidden = true;
      const blanks = [...entry.word].map((letter, i) => i === 0 ? letter : /[a-z]/i.test(letter) ? '_' : letter === ' ' ? '\u2003' : letter).join(' ');
      const first = entry.word[0];
      const input = el('input', { autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'İngilizce cevap', lang: 'en' });
      input.value = first;
      const check = el('button', { type: 'submit', class: 'answer' }, 'Kontrol et');
      const reveal = button('Cevabı göster', () => grade(null), 'secondary');

      function grade(value) {
        const given = value === null ? '' : normalize(value);
        const right = given === normalize(entry.word) || given === normalize(entry.word.slice(1));
        if (right) correct++;
        else missed.push(entry);
        input.disabled = check.disabled = reveal.disabled = true;
        feedback.textContent = right ? 'Doğru!' : 'Doğru cevap: ' + entry.word;
        feedback.classList.add(right ? 'correct' : 'incorrect');
        next.hidden = false;
        feedback.focus();
      }

      const form = el('form', { class: 'spell-form' }, input, check);
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (!input.disabled) grade(input.value);
      });
      const hint = entry.hint.replace(new RegExp(entry.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '…');
      show(heading('Kelime quizi', 'Soru ' + (position + 1) + ' / ' + questions.length, back, backLabel),
        el('section', { class: 'quiz-panel' },
          el('progress', { value: position + 1, max: questions.length, 'aria-label': 'Quiz ilerlemesi' }),
          el('p', { class: 'muted' }, entry.label),
          el('h2', { class: 'prompt', lang: 'tr' }, hint),
          el('p', { class: 'blanks', lang: 'en', 'aria-label': entry.word.length + ' harfli, ilk harf ' + first }, blanks),
          form, reveal, feedback, next));
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }

    function result() {
      show(heading('Quiz tamamlandı', correct + ' / ' + questions.length + ' doğru', back, backLabel),
        ...(missed.length ? [el('h2', {}, 'Tekrar edilecek kelimeler'),
          el('ul', { class: 'rows' }, ...missed.map(entry => el('li', {}, el('span', { class: 'row' },
            el('strong', { lang: 'en' }, entry.word), el('span', {}, entry.hint)))))] : []),
        el('div', { class: 'result-actions' },
          ...(extra ? [button(extra[0], extra[1], 'secondary')] : []), button('Sıradaki quiz', again)));
    }

    displayQuestion();
  }

  function lookalikeList() {
    show(heading('Benzer kelimeler', 'Yazılışı ya da söylenişi birbirine benzeyen kelimeler.', menu, 'Seçimler'),
      lookalikes.length ? el('ul', { class: 'rows' }, ...lookalikes.map((unit, i) => el('li', {},
        button(el('span', {}, el('strong', {}, 'Ünite ' + (i + 1) + ' · ' + unit.name), el('span', {}, unit.words.length + ' kelime')),
          () => lookalikeUnit(i), 'row feature'))))
        : el('p', {}, 'Henüz kelime eklenmedi.'));
  }

  function lookalikeUnit(index) {
    const unit = lookalikes[index];
    show(heading('Ünite ' + (index + 1), unit.name, lookalikeList, 'Benzer kelimeler'),
      quizCard('Ünite quizi', 'wordroom.lookalikes.' + index, unit.words, () => lookalikeUnit(index), 'Ünite ' + (index + 1)),
      el('div', { class: 'syn-words' }, ...unit.words.map(item => el('details', { class: 'syn-word' },
        el('summary', {}, el('strong', { lang: 'en' }, item.word)),
        el('div', { class: 'example-item' },
          el('p', {}, item.translation),
          el('blockquote', { lang: 'en' }, '“' + item.example.quote + '”'),
          el('p', {}, item.example.translation),
          el('cite', {}, item.example.source))))));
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

  function grammarList() {
    show(heading('Grammar', 'Takıldığın konular, kısa ve öz.', menu, 'Seçimler'),
      grammar.length ? el('ul', { class: 'rows' }, ...grammar.map(topic => el('li', {},
        button(el('span', {}, el('strong', { lang: 'en' }, topic.title), el('span', {}, topic.source)),
          () => grammarTopic(topic), 'row'))))
        : el('p', {}, 'Henüz konu eklenmedi.'));
  }

  function synonymList() {
    show(heading('Eş anlamlılar', 'Türkçe bir kelimeyi İngilizcede söylemenin farklı yolları.', menu, 'Seçimler'),
      synonyms.length ? el('ul', { class: 'rows' }, ...synonyms.map(topic => el('li', {},
        button(el('span', {}, el('strong', {}, topic.tr),
          el('span', { lang: 'en' }, topic.groups.flatMap(group => group.words).slice(0, 5).map(item => item.word).join(', ') + ' …')),
          () => synonymTopic(topic), 'row'))))
        : el('p', {}, 'Henüz kelime eklenmedi.'));
  }

  function synonymTopic(topic) {
    const total = topic.groups.reduce((sum, group) => sum + group.words.length, 0);
    const known = new Map(words.filter(entry => entry.definition).map(entry => [normalize(entry.word), entry]));
    show(heading(topic.tr, total + ' İngilizce kelime', synonymList, 'Eş anlamlılar'),
      quizCard('Kelime quizi', 'wordroom.synonyms.' + topic.tr, spellEntries(topic), () => synonymTopic(topic), topic.tr, spellCycle),
      el('article', { class: 'entry synonyms' },
        el('p', { class: 'summary' }, topic.summary),
        ...topic.groups.map(group => el('section', { class: 'rule' },
          el('h2', {}, group.label),
          ...(group.note ? [el('p', { class: 'muted' }, group.note)] : []),
          el('div', { class: 'syn-words' }, ...group.words.map(item => {
            const entry = known.get(normalize(item.word));
            return el('details', { class: 'syn-word' },
              el('summary', {}, el('strong', { lang: 'en' }, item.word), el('span', {}, item.translation)),
              el('div', { class: 'example-item' },
                el('blockquote', { lang: 'en' }, '“' + item.example.quote + '”'),
                el('p', {}, item.example.translation),
                el('cite', {}, item.example.source),
                ...(entry ? [button('Sözlükte aç →', () => detail(entry, () => synonymTopic(topic), topic.tr), 'back link')] : [])));
          })))),
        el('p', { class: 'source-note' }, topic.sourceNote || '')));
  }

  const cleanAnswer = text => text.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/[.?!]+$/, '');

  function choiceItem(item) {
    const [before, after = ''] = item.prompt.split('___');
    const mark = el('span', { class: 'mark', role: 'status' });
    const options = item.options.map(option => button(option, () => {
      const right = item.answers.includes(option);
      mark.textContent = right ? '✓' : '✗ ' + item.answers.join(' / ');
      mark.className = 'mark ' + (right ? 'correct' : 'incorrect');
      options.forEach(other => other.classList.toggle('picked', other === node(option)));
    }, 'answer small'));
    const node = option => options[item.options.indexOf(option)];
    const box = el('div', { class: 'gap-item' },
      el('p', { lang: 'en' }, before, el('span', { class: 'blank' }, '…'), after), ...options, mark);
    box.reveal = () => {
      mark.textContent = item.answers.join(' / ');
      mark.className = 'mark revealed';
    };
    return box;
  }

  function exerciseItem(item) {
    if (item.options) return choiceItem(item);
    const [before, after = ''] = item.prompt.split('___');
    const input = el('input', { autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Cevap', lang: 'en' });
    const mark = el('span', { class: 'mark', role: 'status' });
    function check() {
      const value = cleanAnswer(input.value);
      if (!value) return;
      const right = item.answers.some(answer => cleanAnswer(answer) === value);
      mark.textContent = right ? '✓' : '✗ ' + item.answers.join(' / ');
      mark.className = 'mark ' + (right ? 'correct' : 'incorrect');
    }
    const form = el('form', { class: 'gap-item' },
      el('p', { lang: 'en' }, before, input, after),
      el('button', { type: 'submit', class: 'answer small' }, 'Kontrol et'), mark);
    form.addEventListener('submit', event => { event.preventDefault(); check(); });
    form.reveal = () => {
      mark.textContent = item.answers.join(' / ');
      mark.className = 'mark revealed';
    };
    return form;
  }

  function grammarTopic(topic) {
    const exercises = topic.exercises.map(exercise => {
      const forms = exercise.items.map(exerciseItem);
      return el('section', { class: 'exercise' },
        el('h3', {}, exercise.title, ' ', el('span', { class: 'source-tag' }, exercise.source)),
        el('p', { class: 'muted' }, exercise.instruction),
        ...forms,
        button('Cevapları göster', () => forms.forEach(form => form.reveal()), 'back'));
    });
    show(heading(el('span', { lang: 'en' }, topic.title), topic.source, grammarList, 'Grammar'),
      el('article', { class: 'entry grammar' },
        el('p', { class: 'summary' }, topic.summary),
        el('table', { class: 'compare' },
          el('thead', {}, el('tr', {}, ...(topic.compareHeads || ['Kalıp', 'Sonrası', 'Karşılaştırma', 'Ne zaman']).map(text => el('th', {}, text)))),
          el('tbody', {}, ...topic.compare.map(row => el('tr', {},
            el('td', { lang: 'en' }, el('strong', {}, row.form)), el('td', {}, row.after), el('td', { lang: 'en' }, row.link), el('td', {}, row.use))))),
        ...topic.sections.map(section => el('section', { class: 'rule' },
          el('h2', {}, section.title),
          el('p', {}, section.text),
          el('ul', { class: 'chips patterns', lang: 'en' }, ...section.patterns.map(pattern => el('li', {}, pattern))),
          el('dl', {}, ...section.examples.map(example => el('div', {},
            el('dt', { lang: 'en' }, example.en), el('dd', {}, example.tr)))))),
        el('section', { class: 'rule' },
          el('h2', {}, 'Dikkat'),
          el('ul', { class: 'pitfalls' }, ...topic.pitfalls.map(pitfall => el('li', {},
            el('span', { class: 'incorrect', lang: 'en' }, '✗ ' + pitfall.wrong), ' ',
            el('span', { class: 'correct', lang: 'en' }, '✓ ' + pitfall.right),
            el('small', {}, pitfall.note))))),
        el('h2', {}, 'Alıştırmalar'),
        ...exercises,
        el('p', { class: 'source-note' }, topic.sourceNote || 'Konu anlatımı ' + topic.source + ' esas alınarak Türkçe özetlendi; alıştırmalar ve cevaplar kitaptan, cevap anahtarıyla kontrol edildi.')));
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
    playQuiz(questions, () => partScreen(partIndex), 'Vocab', 'Tekrar çöz', () => runQuiz(partIndex));
  }

  function playQuiz(questions, back, backLabel, againLabel, again, onDone, extra) {
    let position = 0;
    let correct = 0;
    const missed = [];

    function displayQuestion() {
      const { entry, answer, options, prompt, toEnglish } = questions[position];
      const finalQuestion = position === questions.length - 1;
      const feedback = el('p', { role: 'status', class: 'feedback', tabindex: '-1' });
      const next = button(finalQuestion ? 'Sonucu gör' : 'Sonraki soru', () => {
        position++;
        if (finalQuestion) {
          onDone?.();
          result();
        }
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
      show(heading('Vocab Quiz', 'Soru ' + (position + 1) + ' / ' + questions.length, back, backLabel),
        el('section', { class: 'quiz-panel' },
          el('progress', { value: position + 1, max: questions.length, 'aria-label': 'Quiz ilerlemesi' }),
          el('p', {}, toEnglish ? 'İngilizce karşılığı hangisi?' : 'Türkçe karşılığı hangisi?'),
          el('h2', { class: 'prompt', lang: toEnglish ? 'tr' : 'en' }, prompt),
          answerArea, feedback, next));
    }

    function result() {
      show(heading('Quiz tamamlandı', correct + ' / ' + questions.length + ' doğru', back, backLabel),
        ...(missed.length ? [el('h2', {}, 'Tekrar edilecek kelimeler'),
          wordRows(missed, entry => detail(entry, result, 'Quiz sonucu'))] : []),
        el('div', { class: 'result-actions' },
          ...(extra ? [button(extra[0], extra[1], 'secondary')] : []), button(againLabel, again)));
    }

    displayQuestion();
  }

  home();
}

try {
  const [list, content, grammar, synonyms, lookalikes] = await Promise.all([load('./data/words.txt', 'text'), load('./data/entries.json', 'json'),
    load('./data/grammar.json', 'json'), load('./data/synonyms.json', 'json'), load('./data/lookalikes.json', 'json')]);
  const words = [...new Set(list.split(/\r?\n/).map(normalize).filter(Boolean))];
  start(words.map(word => ({ ...(Object.hasOwn(content, word) ? content[word] : {}), word })), grammar, synonyms, lookalikes);
} catch (error) {
  console.error(error);
  show(el('h1', {}, 'Kelime listesi yüklenemedi'),
    el('p', {}, 'Uygulamayı bir HTTP sunucusu üzerinden açıp tekrar deneyin.'));
}
