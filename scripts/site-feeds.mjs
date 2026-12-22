const base = 'https://tvut.3678dairy.com';
const xml = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const validDate = value => value && Number.isFinite(Date.parse(value)) ? new Date(value) : null;
const declaration = '<?xml version="1.0" encoding="UTF-8"?>\n';

export function sitemap(entries, rows, edits) {
  const pages = new Map([['/',null],['/review/',null],['/review/notice/',null]]);
  for (const entry of entries) pages.set(entry.url,null);
  for (const edit of edits) {
    if (pages.has(edit.path)) pages.set(edit.path,validDate(edit.published_at));
  }
  for (const row of rows) pages.set('/review/notice/'+row.slug+'/',validDate(row.published_at));
  const urls = Array.from(pages, ([path,date]) =>
    '  <url><loc>'+xml(base+path)+'</loc>'+(date ? '<lastmod>'+date.toISOString()+'</lastmod>' : '')+'</url>');
  return declaration+'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>\n';
}

export function rss(rows) {
  const items = rows.map(row=>{
    const link=base+'/review/notice/'+row.slug+'/';
    const date=validDate(row.published_at);
    return '  <item><title>'+xml(row.title)+'</title><link>'+link+'</link><guid isPermaLink="true">'+link+
      '</guid><description>'+xml(row.description)+'</description>'+(date?'<pubDate>'+date.toUTCString()+'</pubDate>':'')+'</item>';
  });
  return declaration+'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n'+
    '<title>일상팔레트 | 티벗 퀴즈와 방송 안내</title><link>'+base+'/review/notice/</link>'+
    '<atom:link href="'+base+'/rss.xml" rel="self" type="application/rss+xml"/>'+
    '<description>티벗 이용 방법과 프로그램별 시청자 참여 안내</description><language>ko-KR</language>\n'+
    items.join('\n')+'\n</channel></rss>\n';
}

export async function serveFeed({request,env}, entries=null) {
  if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  const isMap=entries!==null;
  const headers={'Content-Type':(isMap?'application/xml':'application/rss+xml')+'; charset=utf-8',
    'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'};
  try {
    const db=env.TVUT_ADMIN_DB;
    const columns=isMap?'slug,published_at':"slug,published_at,json_extract(published,'$.title') AS title,json_extract(published,'$.description') AS description";
    const {results}=await db.prepare('SELECT '+columns+' FROM admin_articles WHERE published IS NOT NULL ORDER BY published_at DESC,slug'+(isMap?'':' LIMIT 50')).all();
    const rows=results.filter(row=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) && row.slug.length<=80);
    let edits=[];
    if (isMap) {
      try {
        edits=(await db.prepare('SELECT path,published_at FROM admin_static_edits WHERE published IS NOT NULL').all()).results;
      } catch (err) {
        if (!/no such table: admin_static_edits/i.test(err.message)) throw err;
      }
    }
    return new Response(request.method==='HEAD'?null:isMap?sitemap(entries,rows,edits):rss(rows),{headers});
  } catch {
    return new Response(null,{status:503,headers:{'Cache-Control':'no-store','Retry-After':'60'}});
  }
}
