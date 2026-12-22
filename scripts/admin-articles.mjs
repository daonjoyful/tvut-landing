const base = 'https://tvut.3678dairy.com';
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isCover = value => /^\/assets\/article-covers\/[a-z0-9-]+\.(?:png|jpe?g|webp)$/.test(value || '') || /^\/media\/article\/[0-9a-f-]{36}$/.test(value || '');

export function articleData(form) {
  const slug = (form.get('slug') || '').trim();
  const title = (form.get('title') || '').trim();
  const description = (form.get('description') || '').trim();
  const body = (form.get('body') || '').trim();
  const summary = (form.get('summary') || '').trim(), buttonLabel = (form.get('button_label') || '').trim(), buttonUrl = (form.get('button_url') || '').trim();
  const thumbnail = (form.get('thumbnail') || '').trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) throw Error('주소는 영문 소문자, 숫자, 하이픈으로 입력해 주세요.');
  if (!title || title.length > 150 || !description || description.length > 300 || !body || body.length > 50000) throw Error('제목, 검색 설명과 본문을 입력해 주세요.');
  if (summary.length > 3000 || buttonLabel.length > 80 || buttonUrl.length > 2048 || Boolean(buttonLabel) !== Boolean(buttonUrl)) throw Error('요약 또는 버튼을 확인해 주세요.');
  if (buttonUrl && !(buttonUrl.startsWith('/') && !buttonUrl.startsWith('//')) && !/^https:\/\//i.test(buttonUrl)) throw Error('버튼에는 사이트 내 경로 또는 HTTPS 주소를 사용해 주세요.');
  if (buttonUrl && /[\s\\\u0000-\u001f]/.test(buttonUrl)) throw Error('버튼 주소를 확인해 주세요.');
  if (thumbnail && !isCover(thumbnail)) throw Error('대표 이미지 주소를 확인해 주세요.');
  return {slug,title,description,body,summary,buttonLabel,buttonUrl,thumbnail,layoutVersion:3,actionStyle:'raised'};
}
function inlineText(text) {
  return escape(text).replace(/\[버튼:([^\]\n]+)\]\((https:\/\/[^\s)\\]+|\/(?!\/)[^\s)\\]*)\)/g, '<a class="article-inline-button" href="$2" rel="noopener noreferrer">$1</a>').replace(/\[([^\]\n]+)\]\((https:\/\/[^\s)\\]+|\/(?!\/)[^\s)\\]*)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>').replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
}
// Only add a visual break at a complete sentence. Links, quotes and emphasis stay intact.
function readableParagraph(line) {
  const html = inlineText(line);
  const length = str => str.replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|#39);/g,' ').length;
  const total = length(html);
  if (total <= 105 || html.includes('article-inline-button')) return html;
  const tokens = /<a [^>]+>.*?<\/a>|<strong>.*?<\/strong>|“[^”]*”|‘[^’]*’|&quot;.*?&quot;|([다요죠까][.?!] +)/g;
  const result=[];
  let start=0, remaining=total;
  for (const match of html.matchAll(tokens)) {
    if (!match[1]) continue;
    const end=match.index+match[0].length;
    const size=length(html.slice(start,end));
    if (size < 20) continue;
    if (remaining-size < 24) break;
    result.push(html.slice(start,end));
    start=end;
    remaining-=size;
    if (remaining <= 100) break;
  }
  if (!result.length) return html;
  result.push(html.slice(start));
  return result.join('<span class="mobile-break" aria-hidden="true"></span>');
}
export function renderBody(body, button='') {
  let result='', paragraph=[], list=null, inserted=false;
  const flushParagraph=()=>{
    if (!paragraph.length) return;
    const tags = paragraph.length===1 && /^#[^\s#]+(?:\s+#[^\s#]+)+$/.test(paragraph[0]);
    result+=(tags?'<p class="article-tags">':'<p>')+paragraph.map(readableParagraph).join('<br>')+'</p>';
    paragraph=[];
  };
  const closeList=()=>{if(list){result+='</'+list+'>';list=null;}};
  for(const line of body.replace(/\r\n?/g,'\n').split('\n')) {
    if(!line.trim()){flushParagraph();closeList();continue;}
    const card=/^\[관련글:([^|\]\n]{1,150})\|(https:\/\/[^\s|\]]+)\|(https:\/\/[^\s\]]+|\/(?!\/)[^\s\]]+)\]$/.exec(line.trim());
    if(card){
      let valid=false;
      try { const dest=new URL(card[2]); const img=new URL(card[3],base); valid=['https:'].includes(dest.protocol)&&['tvut.3678dairy.com','daonjoyful.com'].includes(dest.hostname)&&img.protocol==='https:'&&['tvut.3678dairy.com','daonjoyful.com'].includes(img.hostname)&&!dest.username&&!dest.password&&!img.username&&!img.password; } catch {}
      if(valid){flushParagraph();closeList();result+='<a class="article-related-card" href="'+escape(card[2])+'" rel="noopener noreferrer"><img src="'+escape(card[3])+'" alt="" loading="lazy"><span>'+escape(card[1])+'</span></a>';continue;}
    }
    const heading=/^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if(heading){flushParagraph();closeList();if(!inserted && heading[1]==='##'){result+=button;inserted=true;}const tag=heading[1].length===2?'h2':'h3';result+='<'+tag+'>'+inlineText(heading[2])+'</'+tag+'>';continue;}
    const item=/^\s*(?:([-*])\s+|(\d+)\.\s+)(.+)$/.exec(line);
    if(item){flushParagraph();const tag=item[1]?'ul':'ol';if(list!==tag){closeList();list=tag;result+='<'+tag+'>';}result+='<li>'+inlineText(item[3])+'</li>';continue;}
    closeList();paragraph.push(line);
  }
  flushParagraph();closeList();return result+(inserted?'':button);
}
export async function ensureArticles(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_articles (slug TEXT PRIMARY KEY, draft TEXT NOT NULL, published TEXT, updated TEXT NOT NULL, published_at TEXT)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_article_revisions (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL, content TEXT NOT NULL, saved_at TEXT NOT NULL)').run();
}
export async function articleList(db) {
  await ensureArticles(db);
  return (await db.prepare('SELECT slug,draft,published,updated,published_at FROM admin_articles ORDER BY updated DESC').all()).results;
}
export async function publishedArticles(db) {
  await ensureArticles(db);
  return (await db.prepare('SELECT slug,published,published_at FROM admin_articles WHERE published IS NOT NULL ORDER BY published_at DESC LIMIT 500').all()).results;
}
export async function articleGet(db, slug) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '') || slug.length > 80) return null;
  await ensureArticles(db);
  return db.prepare('SELECT slug,draft,published,updated,published_at FROM admin_articles WHERE slug=?').bind(slug).first();
}
export async function articleSave(db, form) {
  const data = articleData(form), oldSlug = form.get('old_slug') || '';
  if (oldSlug && oldSlug !== data.slug) throw Error('기존 글의 주소는 변경할 수 없습니다.');
  await ensureArticles(db);
  const old = await articleGet(db,data.slug);
  if (old && !oldSlug) throw Error('이미 사용 중인 글 주소입니다.');
  if (oldSlug && !old) throw Error('수정할 글을 찾을 수 없습니다.');
  if (old && form.get('version') !== old.updated) throw Error('다른 곳에서 글이 변경되었습니다. 다시 불러온 뒤 수정해 주세요.');
  const time = new Date().toISOString() + '-' + crypto.randomUUID();
  if (old) {
    const result = await db.prepare('UPDATE admin_articles SET draft=?,updated=? WHERE slug=? AND updated=?').bind(JSON.stringify(data),time,data.slug,old.updated).run();
    if (result.meta.changes !== 1) throw Error('다른 곳에서 글이 변경되었습니다. 다시 불러온 뒤 수정해 주세요.');
  } else {
    await db.prepare('INSERT INTO admin_articles(slug,draft,updated) VALUES(?,?,?)').bind(data.slug,JSON.stringify(data),time).run();
  }
  return data.slug;
}
export async function articlePublish(db, slug, version) {
  const old = await articleGet(db,slug);
  if (!old || old.updated !== version) throw Error('글이 변경되었습니다. 다시 확인한 뒤 발행해 주세요.');
  const time = new Date().toISOString();
  const [,result] = await db.batch([
    db.prepare('INSERT INTO admin_article_revisions(slug,content,saved_at) SELECT slug,published,? FROM admin_articles WHERE slug=? AND updated=? AND published IS NOT NULL').bind(time,slug,version),
    db.prepare('UPDATE admin_articles SET published=draft,published_at=? WHERE slug=? AND updated=?').bind(time,slug,version)
  ]);
  if (result.meta.changes !== 1) throw Error('글이 변경되었습니다. 다시 확인한 뒤 발행해 주세요.');
}
export async function articleRestore(db,slug,version) {
  const old = await articleGet(db,slug);
  if (!old || old.updated !== version || !old.published) throw Error('글이 변경되었습니다. 다시 확인해 주세요.');
  const revision = await db.prepare('SELECT id,content FROM admin_article_revisions WHERE slug=? ORDER BY id DESC LIMIT 1').bind(slug).first();
  if (!revision) throw Error('복구할 이전 발행본이 없습니다.');
  const time = new Date().toISOString();
  const [,result] = await db.batch([
    db.prepare('INSERT INTO admin_article_revisions(slug,content,saved_at) SELECT slug,published,? FROM admin_articles WHERE slug=? AND updated=? AND published IS NOT NULL').bind(time,slug,version),
    db.prepare('UPDATE admin_articles SET published=?,published_at=? WHERE slug=? AND updated=?').bind(revision.content,time,slug,version)
  ]);
  if (result.meta.changes !== 1) throw Error('글이 변경되었습니다. 다시 확인해 주세요.');
}
export async function articleHasRevision(db,slug) {
  return Boolean(await db.prepare('SELECT id FROM admin_article_revisions WHERE slug=? LIMIT 1').bind(slug).first());
}
const articleAdHead = '<link rel="stylesheet" href="/assets/reading-space.css?v=4"><script defer src="/assets/reading-space.js?v=4"></script><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8725245499043064" data-overlays="collapsed-bottom" crossorigin="anonymous"></script>';
function placeArticleAd(html) {
  const unit = '<div class="review-ad wrap article-ad" aria-label="광고"><p class="ad-label">광고</p><ins class="adsbygoogle" style="display:block;width:100%" data-ad-client="ca-pub-8725245499043064" data-ad-slot="6891660609" data-ad-format="horizontal" data-full-width-responsive="false"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script></div>';
  // Keep lists, call-to-action buttons and related stories together.
  const end = html.search(/<h2>[^<]*(?:함께 보면|관련 글|자주 묻는|FAQ)|<a class="article-related-card"|<p class="article-tags"/i);
  const body = end<0 ? html : html.slice(0,end);
  const breaks = [...body.matchAll(/<p>(?:(?!<\/p>)[\s\S])*?<\/p>/g)]
    .filter(m=>!m[0].includes('<a ') && !/^<(?:a |p class=|p><a )/.test(html.slice(m.index+m[0].length)))
    .map(m=>m.index+m[0].length);
  const midpoint=body.length/2;
  const split=breaks.sort((a,b)=>Math.abs(a-midpoint)-Math.abs(b-midpoint))[0] ?? html.length;
  return html.slice(0,split)+unit+html.slice(split);
}
export function renderArticle(data, preview = false) {
  const blocks=data.body.replace(/^(##\s+[^\n]+)\n(?!\n)/gm,'$1\n\n').split(/\n\s*\n|\n(?=##\s)/).map(x=>x.trim()).filter(Boolean);
  const button = data.buttonLabel && data.buttonUrl ? '<p class="life-cta"><a href="'+escape(data.buttonUrl)+'">'+escape(data.buttonLabel)+'</a></p>' : '';
  let inserted=false;
  const paras = data.layoutVersion===3 ? renderBody(data.body,button) : data.layoutVersion===2 ? blocks.map((x,i)=>{const heading=/^##\s+(.+)$/.exec(x);if(heading){const prefix=!inserted?(inserted=true,button):'';return prefix+'<h2>'+escape(heading[1])+'</h2>';}return '<p>'+escape(x).replace(/\n/g,'<br>')+'</p>';}).join('')+(inserted?'':button) : blocks.map(x=>'<p>'+escape(x).replace(/\n/g,'<br>')+'</p>').join('');
  const summary=data.layoutVersion>=2 && data.summary ? '<aside class="life-summary"><strong>이 글 요약 정리</strong><ul>'+data.summary.split(/\n/).filter(Boolean).map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul></aside>' : '';
  const thumbnail=isCover(data.thumbnail) ? data.thumbnail : '';
  const imageSrc=preview && thumbnail.startsWith('/media/article/') ? '/admin/article-image?id='+encodeURIComponent(thumbnail.split('/').pop()) : thumbnail;
  const cover=thumbnail ? '<figure class="review-cover article-cover"><img src="'+escape(imageSrc)+'" alt="'+escape(data.title)+' 안내용 이미지" width="1672" height="941" decoding="async">'+(data.layoutVersion===3?'':'<figcaption>이해를 돕기 위한 AI 생성 이미지</figcaption>')+'</figure>' : '';
  const url = base+'/review/notice/'+encodeURIComponent(data.slug)+'/';
  // Keep existing publications unchanged. New saves carry the preview style into publication.
  const actionStyles = data.layoutVersion >= 2 && (preview || data.actionStyle === 'raised') &&
    (button || paras.includes('class="article-inline-button"'))
    ? '<link rel="stylesheet" href="/assets/article-actions.css?v=1">' : '';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="${preview?'noindex,nofollow':'index,follow'}"><title>${escape(data.title)}</title><meta name="description" content="${escape(data.description)}"><meta property="og:title" content="${escape(data.title)}"><meta property="og:description" content="${escape(data.description)}"><meta property="og:image" content="${base}${escape(thumbnail || '/assets/tvut-main-square-v2.jpg')}"><meta property="og:url" content="${escape(url)}"><link rel="alternate" type="application/rss+xml" title="티벗 새 글" href="/rss.xml"><link rel="canonical" href="${escape(url)}"><link rel="stylesheet" href="/review.css?v=broadcast-1">${data.layoutVersion>=2?'<link rel="stylesheet" href="/assets/life-article.css?v=4">':''}${actionStyles}${preview?"":articleAdHead}${preview?'':'<script defer src="/assets/site-analytics.js?v=3"></script>'}</head><body${preview?'':' class="google-anno-skip"'}>${preview?'':'<div id="tvut-reader" role="region" aria-label="방송 정보 글">'}<header class="review-header shared"><div class="review-wrap review-header-inner"><a class="review-brand" href="/">티벗 퀴즈 안내</a><nav class="review-nav" aria-label="방송과 글"><a href="/review/">방송 선택</a><a href="/review/notice/">정보 글</a></nav></div></header><main class="review-main review-wrap reading-page"><article class="review-article${data.layoutVersion>=2?' life-article':''}${data.slug==='tvut-app-install-guide'?' article-animated-actions':''}">${preview?'<p>관리자 미리보기 · 공개되지 않은 내용이 포함될 수 있습니다.</p>':''}<h1>${escape(data.title)}</h1>${cover}${summary}${preview?paras:placeArticleAd(paras)}${data.layoutVersion>=2?'':'<div class="review-actions"><a class="review-button" href="/">티벗 설치·가입 안내</a></div>'}</article></main><footer class="review-footer"><div class="review-wrap"><a href="/">티벗 안내로 돌아가기</a></div></footer>${preview?'':'</div>'}</body></html>`;
}
const articleCategories = [
  {id:'tvut',label:'티벗 설치·이용'}, {id:'amplaza',label:'아침마당'},
  {id:'reallive',label:'2TV 생생정보'}, {id:'whatever',label:'무엇이든 물어보세요'},
  {id:'sixhour',label:'6시 내고향'}
];
function articleCategory(article,slug) {
  const text = `${article.title || ''} ${slug || ''}`.toLowerCase();
  if (/아침\s*마당|amplaza/.test(text)) return 'amplaza';
  if (/생생\s*정보|reallive/.test(text)) return 'reallive';
  if (/무엇이든\s*물어보세요|whatever/.test(text)) return 'whatever';
  if (/6\s*시\s*내\s*고향|sixhour|six-hour/.test(text)) return 'sixhour';
  if (/티벗|tvut/.test(text)) return 'tvut';
  return 'other';
}
export function renderArticleIndex(rows, requestedCategory = '') {
  const category = articleCategories.some(c=>c.id===requestedCategory) ? requestedCategory : '';
  const selected = articleCategories.find(c=>c.id===category);
  const articles = rows.flatMap(row=>{
    try {
      const article=JSON.parse(row.published);
      if (!article?.title) return [];
      return [{slug:row.slug, article, group:articleCategory(article,row.slug)}];
    } catch { return []; }
  });
  const filtered = category ? articles.filter(row=>row.group===category) : articles;
  const tabs = [{id:'',label:'전체'},...articleCategories].map(c=>{
    const count=c.id ? articles.filter(row=>row.group===c.id).length : articles.length;
    return `<a href="/review/notice/${c.id?'?category='+c.id:''}"${c.id===category?' aria-current="page"':''}>${escape(c.label)} <span>${count}</span></a>`;
  }).join('');
  const items = filtered.map(({slug,article,group},index)=>{
    const label=articleCategories.find(c=>c.id===group)?.label || '방송 정보';
    const image=isCover(article.thumbnail) ? article.thumbnail : '';
    const cover=image
      ? `<img src="${escape(image)}" width="640" height="360" alt="" decoding="async"${index===0?' fetchpriority="high"':index>1?' loading="lazy"':''}>`
      : `<span class="cover-label">${escape(label)}</span>`;
    return `<li class="topic-${group}">
      <a class="story" href="/review/notice/${encodeURIComponent(slug)}/" aria-labelledby="title-${index}">
        <div class="cover" aria-hidden="true">${cover}</div>
        <div class="story-copy">
          <span class="topic">${escape(label)}</span>
          <h2 id="title-${index}"><strong>${escape(article.title)}</strong></h2>
          <p>${escape(article.description)}</p>
        </div>
        <span class="story-arrow" aria-hidden="true"></span>
      </a>
    </li>`;
  }).join('');
  const title = selected ? selected.label+' 정보 글' : '최신 티벗·방송 정보 글';
  const empty = category==='reallive' ? '생생정보 전용 글을 준비하고 있습니다. 깜짝퀴즈 참여 방법은 방송 안내에서 확인하세요.' : category ? '이 카테고리에 발행된 글이 아직 없습니다.' : '아직 발행된 글이 없습니다.';
  return `<!doctype html><html lang="ko"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escape(title)} | 티벗 퀴즈 안내</title>
    <meta name="description" content="티벗과 방송 참여에 관한 최신 안내 글을 확인하세요.">
    <link rel="alternate" type="application/rss+xml" title="티벗 새 글" href="/rss.xml">
    <link rel="canonical" href="${base}/review/notice/">
    <link rel="stylesheet" href="/assets/notice-list.css?v=2">
    <script defer src="/assets/site-analytics.js?v=3"></script>
  </head><body id="top">
    <header><div class="wrap bar">
      <a class="brand" href="/"><b aria-hidden="true">T</b>티벗 퀴즈 안내</a>
      <a class="more" href="/review/">방송 선택 <span aria-hidden="true">→</span></a>
    </div></header>
    <main class="wrap">
      <h1>${escape(title)}</h1>
      <nav class="article-index-tabs" aria-label="정보 글 카테고리">${tabs}</nav>
      ${items?'<ul class="article-index-list">'+items+'</ul>':'<div class="empty"><p>'+empty+'</p>'+(category==='reallive'?'<a href="/review/reallive/">생생정보 깜짝퀴즈 안내 →</a> ':'')+'<a href="/review/notice/">전체 글 보기 →</a></div>'}
      <footer><a href="/">티벗 설치·퀴즈 참여 안내</a><a href="/review/">방송 리뷰 허브</a><a href="#top">맨 위로 ↑</a></footer>
    </main>
  </body></html>`;
}
