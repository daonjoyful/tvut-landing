import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderArticleIndex } from './scripts/admin-articles.mjs';
import { parsePrograms } from './functions/api/today-programs.js';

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
const paths = home.match(/<nav class="quiz-paths"[^>]*>([\s\S]*?)<\/nav>/)[1];
assert.deepEqual([...paths.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/review/notice/tvut-quiz-participation-guide/','/review/notice/sixhour-quiz-entry/']);
const install = home.match(/<div class="install-row"[^>]*>(.+?)<\/div>/)[1];
assert.match(install,/아침마당.*생생정보.*무엇이든 물어보세요.*tvut-app-install-guide/);
assert.doesNotMatch(install,/내고향/);
const entry=(program,description)=>'<p class="program_title">'+program+'</p><div class="program_desc_box">'+description+'</div>';
assert.deepEqual(parsePrograms(entry('6시 내고향','*8689회.<br /><br /><소백산의 겨울 속으로> (경북 영주)<br />- 문의처')+
  entry('2TV 생생정보','[2TV 생생정보 2671회] 취재 연락처]<br>&lt;생생현장 - 겨울 단양 나들이&gt;')),
  {sixhour:'8689회 · 소백산의 겨울 속으로',reallive:'2671회 · 생생현장 - 겨울 단양 나들이'});
assert.equal(parsePrograms(entry('6시 내고향','*8689회.<br><업체 문의>')).sixhour,'*8689회.');
assert(home.includes('href="https://pf.kakao.com/_JkQbn"'));
for (const group of shows) {
  const page = read('review/'+group+'/index.html');
  assert(page.includes('broadcast-page show-'+group));
  assert.equal((page.match(/class="program-symbol"/g)||[]).length,1);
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
