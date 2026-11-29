"use strict";
for (const group of document.querySelectorAll('[data-filter-group]')) {
  const q=group.querySelector('[data-query]'), year=group.querySelector('[data-year]');
  const records=[...group.querySelectorAll('[data-record]')], count=group.querySelector('[data-count]'), empty=group.querySelector('[data-empty]');
  const normalize=s=>s.normalize('NFKC').toLocaleLowerCase();
  const text=records.map(r=>normalize(r.textContent));
  function apply(){
    const terms=normalize(q.value.trim()).split(/\s+/).filter(Boolean); let shown=0;
    records.forEach((r,i)=>{const match=(!year.value||r.dataset.recordYear===year.value)&&terms.every(t=>text[i].includes(t));r.hidden=!match;if(match)shown++;});
    count.textContent=`${shown} / ${records.length} 件を表示`;empty.hidden=shown!==0;
  }
  q.addEventListener('input',apply);year.addEventListener('change',apply);apply();
}
