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

const applyDictionaryFilter = () => {
  if (!dictionarySearch || !dictionaryTable) return;
  const query = dictionarySearch.value.trim().toLowerCase();
  let visibleCount = 0;
  dictionaryTable.querySelectorAll('tbody tr').forEach((row) => {
    const matches = row.textContent.toLowerCase().includes(query);
    row.hidden = !matches;
    if (matches) visibleCount += 1;
  });
  if (dictionaryEmpty) dictionaryEmpty.hidden = visibleCount !== 0;
};

if (dictionarySearch) {
  dictionarySearch.addEventListener('input', applyDictionaryFilter);
}

// 由 gundam-gcg-exporter 的 name_dictionary.xlsx 載入最新辭典；失敗時保留頁面內建的靜態表格。
const DICTIONARY_XLSX_URL = 'https://raw.githubusercontent.com/teamkiller9999/gundam-gcg-exporter/master/muilt/name_dictionary.xlsx';

if (dictionaryTable && typeof XLSX !== 'undefined') {
  fetch(`${DICTIONARY_XLSX_URL}?t=${Date.now()}`, { cache: 'no-store' })
    .then((response) => {
      if (!response.ok) throw new Error('Unable to load dictionary');
      return response.arrayBuffer();
    })
    .then((buffer) => {
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' })
        .filter((row) => row.some((cell) => String(cell).trim() !== ''));
      if (rows.length < 2) return;

      const [headerRow, ...bodyRows] = rows;
      const columnCount = headerRow.length;

      const thead = document.createElement('thead');
      const headTr = document.createElement('tr');
      headerRow.forEach((cell) => {
        const th = document.createElement('th');
        th.textContent = String(cell).trim();
        headTr.append(th);
      });
      thead.append(headTr);

      const tbody = document.createElement('tbody');
      bodyRows.forEach((row) => {
        const tr = document.createElement('tr');
        for (let i = 0; i < columnCount; i += 1) {
          const td = document.createElement('td');
          td.textContent = String(row[i] ?? '').trim();
          tr.append(td);
        }
        tbody.append(tr);
      });

      dictionaryTable.replaceChildren(thead, tbody);
      applyDictionaryFilter();
    })
    .catch(() => {
      /* 載入失敗時沿用內建靜態表格 */
    });
}