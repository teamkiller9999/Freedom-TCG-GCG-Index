const revealItems = document.querySelectorAll('.reveal');

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('visible');
    observer.unobserve(entry.target);
  });
}, { threshold: 0.12 });

revealItems.forEach((item) => revealObserver.observe(item));

const languagePicker = document.querySelector('.language-picker');
const languageButton = document.querySelector('.language');
const languageMenu = document.querySelector('.language-menu');
const currentLanguage = document.querySelector('#current-language');
const defaultLanguage = 'zh-TW';

const setLanguage = (language, translations) => {
  const dictionary = translations[language] || translations[defaultLanguage];

  document.documentElement.lang = language;
  document.title = dictionary[document.body.dataset.titleKey || 'pageTitle'];
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = dictionary[element.dataset.i18n];
  });
  document.querySelectorAll('[data-i18n-html]').forEach((element) => {
    element.innerHTML = dictionary[element.dataset.i18nHtml];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    element.placeholder = dictionary[element.dataset.i18nPlaceholder];
  });

  currentLanguage.textContent = dictionary.label;
  languageMenu.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-current', String(button.dataset.language === language));
  });
  localStorage.setItem('freedom-tcg-language', language);
};

fetch('lang.json')
  .then((response) => {
    if (!response.ok) throw new Error('Unable to load translations');
    return response.json();
  })
  .then((translations) => {
    Object.entries(translations).forEach(([language, dictionary]) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.role = 'menuitem';
      option.dataset.language = language;
      option.textContent = dictionary.label;
      option.addEventListener('click', () => {
        setLanguage(language, translations);
        languagePicker.classList.remove('open');
        languageButton.setAttribute('aria-expanded', 'false');
      });
      languageMenu.append(option);
    });

    const savedLanguage = localStorage.getItem('freedom-tcg-language');
    const browserLanguage = navigator.language;
    const language = translations[savedLanguage] ? savedLanguage : (translations[browserLanguage] ? browserLanguage : defaultLanguage);
    setLanguage(language, translations);
  })
  .catch(() => {
    currentLanguage.textContent = '繁體中文';
  });

languageButton.addEventListener('click', () => {
  const isOpen = languagePicker.classList.toggle('open');
  languageButton.setAttribute('aria-expanded', String(isOpen));
});

document.addEventListener('click', (event) => {
  if (!languagePicker.contains(event.target)) {
    languagePicker.classList.remove('open');
    languageButton.setAttribute('aria-expanded', 'false');
  }
});

const dictionarySearch = document.querySelector('#dictionary-search');
const dictionaryTable = document.querySelector('.dict-table');
const dictionaryEmpty = document.querySelector('.dict-empty');

// 未輸入搜尋字時只顯示前 50 筆；輸入後搜尋全部資料。
const dictionaryLoadActions = document.querySelector('.dict-load-actions');
const dictionaryLoadMoreButton = document.querySelector('#dict-load-more');
const dictionaryLoadAllButton = document.querySelector('#dict-load-all');
const dictionaryLoadCount = document.querySelector('#dict-load-count');
const DICTIONARY_INITIAL_LIMIT = 50;
let dictionaryVisibleLimit = DICTIONARY_INITIAL_LIMIT;

const applyDictionaryFilter = () => {
  if (!dictionarySearch || !dictionaryTable) return;
  const query = dictionarySearch.value.trim().toLowerCase();
  if (query !== '') dictionaryVisibleLimit = DICTIONARY_INITIAL_LIMIT; // 搜尋時重設，清除後回到 50 筆
  const rows = dictionaryTable.querySelectorAll('tbody tr');
  let visibleCount = 0;
  rows.forEach((row) => {
    const matches = query === ''
      ? visibleCount < dictionaryVisibleLimit
      : row.textContent.toLowerCase().includes(query);
    row.hidden = !matches;
    if (matches) visibleCount += 1;
  });
  if (dictionaryEmpty) dictionaryEmpty.hidden = visibleCount !== 0;
  if (dictionaryLoadActions) {
    dictionaryLoadActions.hidden = query !== '' || visibleCount >= rows.length;
    if (dictionaryLoadCount) dictionaryLoadCount.textContent = `(${visibleCount} / ${rows.length})`;
  }
};

if (dictionaryLoadMoreButton) {
  dictionaryLoadMoreButton.addEventListener('click', () => {
    dictionaryVisibleLimit += DICTIONARY_INITIAL_LIMIT;
    applyDictionaryFilter();
  });
}

if (dictionaryLoadAllButton) {
  dictionaryLoadAllButton.addEventListener('click', () => {
    dictionaryVisibleLimit = Infinity;
    applyDictionaryFilter();
  });
}

if (dictionarySearch) {
  dictionarySearch.addEventListener('input', applyDictionaryFilter);
}

// 由 FreedomGCG-Database (gh-pages) 載入辭典資料，顯示次序：
// phase.json（用語）→ trait.json（特徵/勢力/小隊）→ name_dictionary.json（機體）。
// 注意：github.io 網址會 301 轉址到 http:// 自訂網域，瀏覽器會擋，需直接用 https 自訂網域。
const DICTIONARY_PHASE_URL = 'https://gcg.freedom-tcg.org/JSON/phase.json';
const DICTIONARY_TRAIT_URL = 'https://gcg.freedom-tcg.org/JSON/trait.json';
const DICTIONARY_NAME_URL = 'https://gcg.freedom-tcg.org/JSON/name_dictionary.json';

const fetchDictionaryJson = (url) => fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' })
  .then((response) => {
    if (!response.ok) throw new Error('Unable to load dictionary');
    return response.json();
  });

const toNameRow = (category) => (entry) =>
  [category, entry.name_hk, entry.name_tw, entry.name_cn, entry.name_jp, entry.name_en, entry.name_th];

if (dictionaryTable) {
  Promise.allSettled([
    fetchDictionaryJson(DICTIONARY_PHASE_URL),
    fetchDictionaryJson(DICTIONARY_TRAIT_URL),
    fetchDictionaryJson(DICTIONARY_NAME_URL),
  ])
    .then(([phaseResult, traitResult, nameResult]) => {
      const phases = Array.isArray(phaseResult.value) ? phaseResult.value : [];
      const traits = Array.isArray(traitResult.value) ? traitResult.value : [];
      const names = Array.isArray(nameResult.value) ? nameResult.value : [];

      const sortedTraits = [...traits].sort((a, b) =>
        String(a.order ?? '').localeCompare(String(b.order ?? ''), undefined, { numeric: true }));

      // 欄位順序：分類、香港中文、繁體中文、简体中文、日本語、English、ไทย
      const rows = [
        ...phases.map(toNameRow('用語')),
        ...sortedTraits.map((entry) => [entry.nature, entry['zh-hk'], entry['zh-tw'], entry['zh-cn'], entry.jp, entry.en, entry.th]),
        ...names.map(toNameRow('機體')),
      ];
      if (rows.length === 0) throw new Error('Empty dictionary');

      const tbody = document.createElement('tbody');
      rows.forEach((cells) => {
        const tr = document.createElement('tr');
        cells.forEach((value) => {
          const td = document.createElement('td');
          td.textContent = String(value ?? '').trim();
          tr.append(td);
        });
        tbody.append(tr);
      });

      dictionaryTable.querySelector('tbody').replaceWith(tbody);
      applyDictionaryFilter();
    })
    .catch(() => {
      if (dictionaryEmpty) dictionaryEmpty.hidden = false;
    });
}