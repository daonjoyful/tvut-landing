export function reviewProblems(item) {
  const issues=[];
  const sections=item.generatedSections;
  if (!Array.isArray(sections)||sections.length<2||sections.some(s=>!s?.heading||!Array.isArray(s.paragraphs)||!s.paragraphs.length))
    return ['요약 소제목과 문단이 필요합니다'];
  const paragraphs=[item.generatedIntro,...sections.flatMap(s=>s.paragraphs)];
  const fields=[item.title,...sections.map(s=>s.heading),...paragraphs];
  if (fields.some(t=>typeof t!=='string'||!t.trim())) return ['제목 또는 문단 누락'];
  if (fields.some(t=>/[\ufffd\u0080-\u009f]|\?{3,}|(?:[가-힣]\?){3,}|(?:꾩묠|諛⑹넚|댁긽|�)/u.test(t))) issues.push('문자 깨짐');
  if (fields.some(t=>/\b\d{1,2}:\d\d:\d\d\b|>>|&gt;&gt;|\[음악\]|\[웃음\]/i.test(t))) issues.push('자막 기호 포함');
  const normalized=paragraphs.map(p=>p.replace(/\s+/g,'').trim());
  if (new Set(normalized).size!==paragraphs.length) issues.push('반복 문단');
  if (paragraphs.some(p=>!/[.!?。！？][”’"')\]]*$/.test(p.trim()))) issues.push('미완성 문장 확인 필요');
  const raw=String(item.transcript??'').replace(/\s+/g,'');
  if (normalized.some(p=>p.length>=45&&raw.includes(p))) issues.push('자막 원문 문단');
  return issues;
}
