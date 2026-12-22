(() => {
  const byId = id => document.getElementById('rev-'+id);
  const target=byId('list'), rows=[...target.rows];
  const normalized = text => text.toLowerCase().replace(/\s+/g,'');
  function update() {
    const kind=byId('kind').value, query=normalized(byId('search').value);
    const sort=byId('sort').value;
    const value=row=>{
      const cell=[...row.cells].find(c=>c.dataset.key===sort);
      return cell.dataset.value===''?-Infinity:Number(cell.dataset.value);
    };
    let count=0;
    for(const row of [...rows].sort((a,b)=>value(b)-value(a))){
      row.hidden=(kind!=='all' && row.dataset.kind!==kind) || !normalized(row.cells[0].textContent).includes(query);
      if(!row.hidden) count++;
      target.append(row);
    }
    byId('count').textContent=count+'개 표시 / 전체 '+rows.length+'개';
    byId('empty').hidden=count>0;
  }
  const controls=document.querySelector('.rev-controls');
  controls.hidden=false;
  controls.addEventListener('input',update);
  update();
})();
