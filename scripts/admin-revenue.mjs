// Reporting scope is fixed here, never accepted from request parameters.
const host = 'tvut.3678dairy.com';
const account = 'pub-8725245499043064';
const property = '562387220';
export const periods = {today:'오늘', yesterday:'어제', '7days':'최근 7일', '14days':'최근 14일', '30days':'최근 30일'};
export function dateRange(key, now=new Date()) {
  if (!Object.hasOwn(periods,key)) key='30days';
  const date = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const before = days=>new Date(Date.parse(date)-86400000*days).toISOString().slice(0,10);
  const n=key==='today'?0:key==='yesterday'?1:parseInt(key,10);
  return {key,startDate:before(n),endDate:before(n?1:0)};
}
export function publicPath(value) {
  if (typeof value!=='string' || !/^(?:\/|https?:\/\/)/.test(value)) return null;
  try {
    const url=new URL(value,'https://'+host);
    if (url.hostname!==host || url.port || url.username || url.password) return null;
    const path=url.pathname.replace(/\/index\.html$/,'/').replace(/\/+$/,'')+'/';
    return path==='/' || /^\/review\/(?:[a-z0-9-]+\/)*$/.test(path) ? path : null;
  } catch {return null;}
}
async function json(request,url,options) {
  // Workers supports manual redirects. Reject any 3xx below without forwarding credentials.
  const response=await request(url,{...options,redirect:'manual',signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('report unavailable');
  return response.json();
}
async function authorize(request,secret) {
  const {client_id,client_secret,refresh_token}=JSON.parse(secret);
  const result=await json(request,'https://oauth2.googleapis.com/token',{
    method:'POST',body:new URLSearchParams({client_id,client_secret,refresh_token,grant_type:'refresh_token'})
  });
  if(!result.access_token) throw Error('authorization unavailable');
  return {Authorization:'Bearer '+result.access_token};
}
function number(value) {
  return value==null || value==='' || !Number.isFinite(Number(value)) ? null : Number(value);
}
function add(a,b) {return a==null ? b : b==null ? a : a+b;}
async function ads(request,headers,range,dimension) {
  const url=new URL('https://adsense.googleapis.com/v2/accounts/'+account+'/reports:generate');
  const params=url.searchParams;
  for(const [key,val] of Object.entries({currencyCode:'USD',dateRange:'CUSTOM',reportingTimeZone:'ACCOUNT_TIME_ZONE',
    dimensions:dimension,filters:'DOMAIN_NAME=='+host})) params.set(key,val);
  for(const key of ['startDate','endDate']) {
    range[key].split('-').forEach((value,i)=>params.set(key+'.'+['year','month','day'][i],String(Number(value))));
  }
  const metrics={earnings:'ESTIMATED_EARNINGS',adViews:'PAGE_VIEWS',impressions:'IMPRESSIONS',clicks:'CLICKS'};
  for(const metric of Object.values(metrics)) params.append('metrics',metric);
  const report=await json(request,url, {headers});
  if(report.totalMatchedRows > (report.rows||[]).length) throw Error('incomplete report');
  const data=new Map();
  for(const row of report.rows||[]) {
    const obj=Object.fromEntries(report.headers.map((h,i)=>[h.name,row.cells[i]?.value]));
    const key=dimension==='PAGE_URL'?publicPath(obj.PAGE_URL):obj.DOMAIN_NAME===host?host:null;
    if (!key) continue;
    const item=data.get(key)||{};
    for(const [field,metric] of Object.entries(metrics)) item[field]=add(item[field],number(obj[metric]));
    item.rpm=item.adViews>0 && item.earnings!=null?item.earnings*1000/item.adViews:null;
    data.set(key,item);
  }
  return data;
}
async function ga(request,headers,{startDate,endDate}) {
  const requests=[['pagePath','screenPageViews','totalAdRevenue'],['landingPage','sessions']].map(([name,...metrics])=>({
    dateRanges:[{startDate,endDate}],dimensions:[{name}],metrics:metrics.map(name=>({name})),currencyCode:'USD',
    dimensionFilter:{filter:{fieldName:'hostName',stringFilter:{matchType:'EXACT',value:host}}},limit:100000
  }));
  const {reports}=await json(request,'https://analyticsdata.googleapis.com/v1beta/properties/'+property+':batchRunReports',{
    method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({requests})
  });
  if(reports?.length!==2) throw Error('missing analytics');
  const data=new Map();
  for(const [index,report] of reports.entries()){
    if(report.rowCount>(report.rows||[]).length) throw Error('incomplete analytics');
    for(const row of report.rows||[]){
      const path=publicPath(row.dimensionValues[0].value);
      if(!path)continue;
      const item=data.get(path)||{};
      const field=index===0?'views':'sessions';
      item[field]=add(item[field],number(row.metricValues[0].value));
      if(!index) item.gaRevenue=add(item.gaRevenue,number(row.metricValues[1]?.value));
      data.set(path,item);
    }
  }
  return data;
}
export async function getRevenue(env,entries,key,request=fetch,now=new Date()) {
  const range=dateRange(key,now);
  const adsAuth=authorize(request,env.TVUT_ADSENSE_CREDENTIALS);
  // A missing URL breakdown must not suppress valid totals or GA4 traffic.
  const [site,pages,traffic]=await Promise.all([
    adsAuth.then(h=>ads(request,h,range,'DOMAIN_NAME')).catch(()=>null),
    adsAuth.then(h=>ads(request,h,range,'PAGE_URL')).catch(()=>null),
    authorize(request,env.TVUT_GA_CREDENTIALS).then(h=>ga(request,h,range)).catch(()=>null)
  ]);
  const catalog=new Map();
  for(const item of [...entries,{url:'/',title:'티벗 메인'},{url:'/review/',title:'방송별 안내 목록'},{url:'/review/notice/',title:'정보 글 목록'}]) {
    const path=publicPath(item.url);
    if(path) catalog.set(path,item.title);
  }
  const rows=[];
  for(const [path,title] of catalog) {
    const stats=traffic?.get(path);
    const ad=pages?.get(path);
    rows.push({path,title,article:path.startsWith('/review/notice/')&&path!=='/review/notice/',
      views:traffic?stats?.views??0:null,sessions:traffic?stats?.sessions??0:null,
      gaRevenue:stats?.gaRevenue>0?stats.gaRevenue:null,...ad});
  }
  return {range,rows,site:site?.get(host)??null,siteError:site===null,pageError:pages===null,gaError:traffic===null};
}
