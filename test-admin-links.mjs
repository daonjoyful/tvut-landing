import {strict as assert} from 'node:assert';
import {linkCatalog,appendRelated,appendSiteRelated,eligibleRelated} from './scripts/admin-links.mjs';
import {readFileSync,existsSync} from 'node:fs';
import {linksPage} from './scripts/admin-view.mjs';
import {renderBody} from './scripts/admin-articles.mjs';
const entries=[{url:'/review/notice/install/',title:'티벗 앱 설치 방법 안내'},{url:'/review/amplaza/',title:'아침마당 돌발퀴즈 참여 방법'}];
const articles=[{slug:'tvut-login',published:JSON.stringify({title:'티벗 로그인 방법',body:'[도움말](https://daonjoyful.com/help/)'})},{slug:'draft',published:null}];
const links=linkCatalog([],entries,articles);
links.find(x=>x.url.endsWith('/review/notice/install/')).thumbnail='https://tvut.3678dairy.com/assets/tvut-main-square-v2.jpg';
assert.equal(linkCatalog([{url:'tel:027811000',labels:['전화'],sources:['/review/sixhour/']}],[],[])[0].url,'tel:027811000');
assert(links.some(x=>x.url==='https://daonjoyful.com/help/'));
assert(!links.some(x=>x.url.includes('/draft/')));
const result=appendRelated('첫 문단','티벗 앱 설치 방법','new',links);
assert(result.includes('/review/notice/install/'));
assert(result.includes('함께 보면 유용한 글'));
assert(!result.includes('/review/amplaza/'));
assert(!appendRelated('글','상관없는 내용','new',links).includes('함께 보면 유용한 글'));
assert.equal(appendRelated('[설치](https://tvut.3678dairy.com/review/notice/install/)','티벗 앱 설치 방법','new',links).includes('함께 보면 유용한 글'),false);
assert(!appendRelated('글','아침마당 오늘 방송','new',links).includes('함께 보면 유용한 글'));
assert(!appendRelated('글','티벗 도움말','new',links).includes('daonjoyful.com/help/'));
const approved=linkCatalog([],[],[],[{url:'https://daonjoyful.com/test/',title:'티벗 앱 설치 방법',thumbnail:'https://daonjoyful.com/test.jpg'}]);
assert(appendRelated('글','티벗 앱 설치 방법','new',approved).includes('daonjoyful.com/test/'));
assert(renderBody(appendRelated('글','티벗 앱 설치 방법','new',approved)).includes('class="article-related-card"'));
assert(!renderBody('[관련글:bad|https://evil.example/|https://daonjoyful.com/a.jpg]').includes('class="article-related-card"'));
for (const path of ['/review/amplaza/2026-08-11/','/review/amplaza/2026-08-10/','/review/reallive/2026-08-04/','/review/notice/achim-madang-dream-stage-2026-11-11/']) {
 const item={url:'https://tvut.3678dairy.com'+path,type:'내부 글',labels:['아침마당 도전 무대 출연진'],sources:[]};
 assert.equal(eligibleRelated(item),false);
 assert(!linksPage([item]).includes(item.url));
}
const dated=linkCatalog([],[],[{slug:'fresh',published:JSON.stringify({title:'티벗 앱 설치'}),published_at:'2026-11-15T18:00:00Z'}],[{url:'https://daonjoyful.com/a/',title:'티벗 앱 가입',publishedDate:'2025-07-04'}]);
assert(linksPage(dated).includes('2026-11-16'));
assert(linksPage(dated).includes('2025-07-04'));
assert(linksPage(links).includes('미확인'));
const catalog=JSON.parse(readFileSync('functions/admin/catalog.json','utf8'));
const published=(slug,title)=>({slug,published:JSON.stringify({title,thumbnail:'/assets/article-covers/test.jpg'})});
const live=[
  published('amplaza-quiz-winner-check','티벗 당첨 확인 방법, 아침마당 퀴즈 당첨자 발표'),
  published('amplaza-ars','아침마당 돌발퀴즈 참여 방법'),
  published('tvut-quiz-participation-guide','티벗 퀴즈 참여 방법'),
  published('tvut-app-install-guide','티벗 설치 방법'),
  published('achim-madang-dream-stage-2026-11-11','아침마당 퀴즈 당첨'),
  {slug:'not-public',draft:'아침마당 퀴즈',published:null}
];
const draft='안내\n\n## 자주 묻는 질문\n\n답변\n\n#티벗 #당첨확인';
const attach=(body,title='아침마당 티벗 퀴즈 당첨 확인')=>appendSiteRelated(body,title,'amplaza-quiz-winner-check',catalog,live);
const cards=attach(draft);
assert.equal((renderBody(cards).match(/class="article-related-card"/g)||[]).length,3);
assert(cards.includes('/amplaza-ars/') && cards.includes('/review/amplaza/'));
assert(!/amplaza-quiz-winner-check|dream-stage|not-public|daonjoyful/.test(cards));
assert(cards.indexOf('함께 보면 유용한 글')<cards.indexOf('## 자주 묻는 질문'));
assert.equal(cards,attach(cards));
assert(attach('본문\n\n#티벗').endsWith('\n\n#티벗'));
assert(!attach('[참여](/review/notice/amplaza-ars/)').includes('|https://tvut.3678dairy.com/review/notice/amplaza-ars/'));
assert.equal(attach(draft,'무관한 글'),draft);
for(const entry of catalog){
  const output=attach('본문',entry.title);
  assert(output.includes('|https://tvut.3678dairy.com'+entry.url+'|'));
  const cover=output.match(/\/assets\/review-[a-z-]+v\d+\.jpg/);
  assert(cover && existsSync('.'+cover[0]));
  if(entry.url==='/review/sixhour/')assert(!output.includes('tvut-quiz-participation-guide'));
}
console.log('related links: passed');
