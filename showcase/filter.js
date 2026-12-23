const cards = [...document.querySelectorAll('article')];
const tabs = [...document.querySelectorAll('[data-filter]')];
const search = document.querySelector('input');
let current = 'all';
const normalize = s => s.normalize('NFKC').toLowerCase();
function filter() {
  const words = normalize(search.value).trim().split(/\s+/);
  let count = 0;
  for (const card of cards) {
    const content = normalize(card.dataset.search);
    card.hidden = (current !== 'all' && current !== card.dataset.group) || !words.every(w => content.includes(w));
    if (!card.hidden) count++;
  }
  document.querySelector('.count').textContent = '共 ' + count + ' 件作品';
  document.querySelector('#empty').hidden = count > 0;
}
for (const tab of tabs) {
  tab.addEventListener('click', () => {
    current = tab.dataset.filter;
    for (const button of tabs) button.setAttribute('aria-pressed',String(button === tab));
    filter();
  });
}
search.addEventListener('input',filter);
if (cards.length) {
  document.querySelector('.filters').hidden = false;
  filter();
}
