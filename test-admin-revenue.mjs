import assert from 'node:assert/strict';
import {dateRange,getRevenue,publicPath} from './scripts/admin-revenue.mjs';
import {revenuePage} from './scripts/admin-view.mjs';
import {renderArticle,renderArticleIndex} from './scripts/admin-articles.mjs';

const now=new Date('2026-12-21T15:01:00Z');
assert.deepEqual(dateRange('invalid',now),{key:'30days',startDate:'2026-11-22',endDate:'2026-12-21'});
assert.equal(dateRange('today',now).startDate,'2026-12-22');
assert.equal(dateRange('yesterday',now).endDate,'2026-12-21');
assert.equal(publicPath('//other.example/review/'),null);
assert.equal(publicPath('/admin/'),null);
assert.equal(publicPath('/review/notice/test/index.html?utm_source=mail#test'),'/review/notice/test/');
const entries=['sample','zero','unknown'].map(slug=>({url:'/review/notice/'+slug+'/',title:slug+'<b>'}));
const connection=JSON.stringify({client_id:'sample',client_secret:'sample',refresh_token:'sample'});
const env={TVUT_GA_CREDENTIALS:connection,TVUT_ADSENSE_CREDENTIALS:connection};
const request=async(input,options)=>{
  assert.equal(options.redirect,'manual');
  const url=new URL(input);
  if(url.hostname==='oauth2.googleapis.com')return Response.json({access_token:'temporary'});
  if(url.hostname==='analyticsdata.googleapis.com'){
    const {requests}=JSON.parse(options.body);
    assert(requests.every(r=>r.dimensionFilter.filter.stringFilter.value==='tvut.3678dairy.com'));
    const row=(path,...nums)=>({dimensionValues:[{value:path}],metricValues:nums.map(value=>({value:String(value)}))});
    return Response.json({reports:[{rows:[row(entries[0].url,40,2),row('/review/notice/unknown/',1,0)]},{rows:[row(entries[0].url,23)]}]});
  }
  assert.equal(url.hostname,'adsense.googleapis.com');
  assert.equal(url.searchParams.get('filters'),'DOMAIN_NAME==tvut.3678dairy.com');
  const dim=url.searchParams.get('dimensions');
  const headers=[dim,...url.searchParams.getAll('metrics')].map(name=>({name}));
  const row=(...values)=>({cells:values.map(value=>({value:String(value)}))});
  return Response.json({headers,rows:dim==='DOMAIN_NAME'?[row('tvut.3678dairy.com',12,400,500,3)]:[
    row('https://tvut.3678dairy.com/review/notice/sample',1.25,20,22,2),
    row(entries[0].url+'?src=test',0.25,5,6,1),
    row('https://other.example/review/notice/sample/',100,1,1,1),
    row(entries[1].url,0,1,3,0)
  ]});
};
const data=await getRevenue(env,entries,'7days',request,now);
assert.equal(data.site.earnings,12);
const [a,b,c]=data.rows;
assert.deepEqual([a.views,a.sessions,a.earnings,a.rpm,a.clicks],[40,23,1.5,60,3]);
assert.equal(b.earnings,0);
assert.equal(c.earnings,undefined);
const html=revenuePage(data);
assert.match(html,/sample&lt;b&gt;/);
assert.match(html,/\$0\.00/);
assert.match(html,/미제공/);
assert(!html.includes('temporary'));
const failed=await getRevenue({TVUT_GA_CREDENTIALS:connection},entries,'30days',request,now);
assert(failed.siteError && failed.pageError && !failed.gaError);
assert.equal(failed.rows[0].views,40);
const partial=await getRevenue({TVUT_ADSENSE_CREDENTIALS:connection},entries,'today',request,now);
assert.equal(partial.rows[0].views,null);
assert.equal(partial.site.earnings,12);
const article={title:'예시',description:'소개',slug:'sample',layoutVersion:3,body:'도입 문단\n\n## 제목\n\n본문입니다.\n\n## 다음\n\n끝',buttonLabel:'참여 안내',buttonUrl:'/'};
const published=renderArticle(article);
assert.match(published,/article-actions\.css/);
assert.equal(published.match(/data-ad-slot=/g)?.length,1);
assert(published.indexOf('본문입니다.')<published.indexOf('data-ad-slot'));
assert.match(published,/data-overlays="collapsed-bottom"/);
assert.match(published,/id="tvut-reader".*<\/footer><\/div>/s);
assert.doesNotMatch(renderArticle(article,true),/adsbygoogle|data-ad-slot|site-analytics/);
assert.doesNotMatch(renderArticleIndex([],''),/adsbygoogle/);
console.log('기간·도메인 제한·수익 합산·누락 및 0 구분·독립 오류 처리·공개 글 광고 검사 통과');
