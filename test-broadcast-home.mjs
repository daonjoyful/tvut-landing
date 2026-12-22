import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderArticleIndex } from './scripts/admin-articles.mjs';

const read = file => readFileSync(new URL(file,import.meta.url),'utf8');
const home = read('index.html');
const shows = ['amplaza','reallive','whatever','sixhour'];
const cards = home.match(/<div class="cards">([\s\S]*?)<\/section>/)[1];
assert.deepEqual([...cards.matchAll(/href="\/review\/([a-z]+)\/"/g)].map(m=>m[1]),shows);
assert(home.indexOf('class="articles"')<home.indexOf('data-ad-slot'));
assert(home.includes('<h2 id="programs">'));
assert(home.indexOf('id="show-sixhour"')<home.indexOf('data-ad-slot'));
assert(home.indexOf('id="faq"')<home.indexOf('class="ad-section wrap ad-after-faq"'));
assert.equal((home.match(/<img /g)||[]).length,8);
assert(home.includes('href="/review/notice/tvut-app-install-guide/"'));
assert(home.includes('href="https://pf.kakao.com/_JkQbn"'));
for (const group of shows) {
  const page = read('review/'+group+'/index.html');
  const firstAd = page.indexOf('data-ad-slot');
  const shortcuts = page.match(/class="related-cta top-cta">([\s\S]*?)<\/section>/)[1];
  assert(page.indexOf('class="selected-reading"')<firstAd);
  assert(shortcuts.includes('href="https://pf.kakao.com/_JkQbn"'));
  const related = page.match(/class="selected-reading">([\s\S]*?)<\/section>/)[1];
  assert.equal((related.match(/href="\/review\/notice\//g)||[]).length,3);
  for (const [,id] of page.matchAll(/href="#([^"]+)"/g)) assert(page.includes('id="'+id+'"'));
  if(group==='sixhour') {
    assert(shortcuts.includes('instagram.com/') && shortcuts.includes('youtube.com/'));
    assert(!shortcuts.includes('tvut-app-install'));
    for (const id of ['today','shortcuts','contact']) assert(page.includes('id="'+id+'"'));
  } else {
    assert(shortcuts.includes('tvut-app-install-guide'));
    assert(shortcuts.includes('program.kbs.co.kr'));
  }
}
assert(renderArticleIndex([], 'reallive').includes('href="/review/reallive/"'));
console.log('방송별 메뉴, 참여 경로, 추천 글, 카카오 채널 연결 확인 완료');
