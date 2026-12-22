import assert from 'node:assert/strict';
import {renderArticleIndex,renderBody} from './scripts/admin-articles.mjs';
const rows=[{slug:'amplaza-test',published:JSON.stringify({title:'아침마당 티벗 안내',description:'방송 참여'})},{slug:'sixhour-test',published:JSON.stringify({title:'6시 내고향 오늘 방송',description:'방송 정보'})},{slug:'install',published:JSON.stringify({title:'티벗 설치',description:'가입 안내'})}];
const morning=renderArticleIndex(rows,'amplaza');assert(morning.includes('아침마당 티벗 안내'));assert(!morning.includes('6시 내고향 오늘 방송'));assert(!morning.includes('티벗 설치</strong>'));
assert(renderArticleIndex(rows,'tvut').includes('티벗 설치</strong>'));assert(renderArticleIndex(rows,'sixhour').includes('6시 내고향 오늘 방송'));
assert(renderArticleIndex(rows,'whatever').includes('이 카테고리에 발행된 글이 아직 없습니다.'));
assert(renderArticleIndex([{slug:'test',published:JSON.stringify({title:'<script>alert(1)</script>',description:'<img>'})}]).includes('&lt;script&gt;'));
assert(renderArticleIndex(rows,'invalid').includes('최신 티벗·방송 정보 글'));
console.log('카테고리 분류, 빈 목록 및 HTML 이스케이프 통과');

const article=(slug,thumbnail)=>({slug,published:JSON.stringify({
  title:slug,thumbnail,description:'설명 <img onerror=alert(1)>'
})});
const cover='/media/article/6b3972af-fff8-410b-91d0-b057361461e1';
const page=renderArticleIndex([
  article('whatever-test',cover),
  article('missing',''),
  article('sixhour-market','/assets/article-covers/market.jpg'),
  article('bad','https://example.org/test.png'),
  {slug:'draft',published:null}
]);
assert(page.includes('src="'+cover+'"'));
assert.equal((page.match(/<img /g)||[]).length,2);
assert.equal((page.match(/class="cover-label"/g)||[]).length,2);
assert(!page.includes('/draft/')&&!page.includes('example.org'));
assert(page.includes('loading="lazy"')&&page.includes('fetchpriority="high"'));
assert(page.includes('href="/review/notice/sixhour-market/"'));
assert(page.includes('전체 <span>4</span>'));
assert(page.includes('&lt;img onerror=alert(1)&gt;'));

const introduction='방송을 시청한 날짜와 프로그램을 함께 기억해 두면 도움이 됩니다.';
const quote='“방송에서 본 딸기를 택배로 받을 수 있나요? 한 상자는 얼마인가요?”';
const body=introduction+' '+quote+' **판매처에 물어보세요. 상품마다 조건이 다릅니다.** [메인으로 이동하세요. 방송 안내](https://tvut.3678dairy.com/)에서 확인하세요.';
const html=renderBody(body);
assert(html.includes('class="mobile-break"'));
assert(html.includes(quote)&&html.includes('<strong>판매처에 물어보세요. 상품마다 조건이 다릅니다.</strong>'));
assert(html.includes('>메인으로 이동하세요. 방송 안내</a>'));
assert(renderBody(introduction+' 날짜와 프로그램 이름을 함께 적어 두면 다른 회차와 헷갈리지 않고 다음에 다시 찾아볼 수 있습니다.').includes('mobile-break'));
assert.equal(renderBody(introduction),'<p>'+introduction+'</p>');
assert(renderBody('#방송 #안내').includes('class="article-tags"'));
assert(!renderBody('[버튼:홈페이지](https://tvut.3678dairy.com/)').includes('mobile-break'));
console.log('썸네일·분류별 건수·모바일 문장 구분 및 링크 보존 통과');
