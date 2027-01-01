globalThis.StudyImport=(()=>{
  function init(ctx){
    const {tr:T,esc,periods}=ctx;
    const d=document.createElement('dialog');d.id='studyDraft';d.className='n-dialog';
    document.body.append(d);
    const $=s=>d.querySelector(s);
    let rows=[],controller,run=0,photo='',actor='';
    const blank=()=>({subject:'',day:0,period:0,start:'',end:'',teacher:'',room:'',elective:false});
    const issues=()=>TemuulNovaCore.errors(rows,ctx.snapshot().state.study.classes);
    function check(){
      const problems=issues();
      d.querySelectorAll('fieldset').forEach((fieldset,i)=>{
        const r=rows[i],msg=fieldset.querySelector('small');
        const extra=[!r.teacher&&T('Багш','Teacher'),!r.room&&T('Танхим','Room'),!r.period&&T('Цагийн дугаар','Period')].filter(Boolean);
        msg.textContent=problems[i]==='missing'?T('Нэр, гараг, эхлэх болон дуусах цагийг шалгана уу.','Check name, day and start/end times.'):problems[i]?T('Цаг давхардсан','Time conflict'):extra.length?T('Дутуу · ','Missing · ')+extra.join(', '):'';
        fieldset.classList.toggle('conflict',!!problems[i]);
      });
      $('#n-save').disabled=!rows.length||problems.some(Boolean)||rows.some(r=>r.uncertain)||!!controller;
    }
    function render(){
      const days=T(['Гараг','Даваа','Мягмар','Лхагва','Пүрэв','Баасан','Бямба','Ням'],['Day','Mon','Tue','Wed','Thu','Fri','Sat','Sun']);
      const select=(k,opts,r)=>'<select aria-label="'+esc(opts[0])+'" data-k="'+k+'">'+opts.map((n,j)=>'<option value="'+j+'" '+(j===r[k]?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>';
      const input=(r,k,label,len=60,type='text')=>'<label>'+label+'<input type="'+type+'" data-k="'+k+'" maxlength="'+len+'" value="'+esc(r[k])+'"></label>';
      $('#n-rows').innerHTML=rows.map((r,i)=>`<fieldset data-i="${i}"><legend>${i+1}</legend>
        ${input(r,'subject',T('Хичээл','Subject'),80)}${select('day',days,r)}${select('period',[T('Цагийн дугаар','Period'),...periods.map(x=>x.id+' · '+x.start)],r)}
        ${input(r,'start',T('Эхлэх','Start'),5,'time')}${input(r,'end',T('Дуусах','End'),5,'time')}
        ${input(r,'teacher',T('Багш','Teacher'))}${input(r,'room',T('Танхим','Room'))}
        <label><input type="checkbox" data-k="elective" ${r.elective?'checked':''}> ${T('Сонгон','Elective')}</label>
        ${r.uncertain?'<label><input type="checkbox" data-k="review">'+T('Эргэлзээтэй мөрийг шалгалаа','I reviewed this uncertain row')+'</label>':''}
        <small></small><button data-drop="${i}">${T('Мөр хасах','Remove')}</button></fieldset>`).join('');
      check();
    }
    async function prepare(file){
      const id=++run;controller?.abort();controller=null;photo='';$('#n-read').disabled=true;
      $('output').textContent='';$('img').hidden=true;
      try{
        if(!file||!file.type.startsWith('image/')||file.type.includes('svg')||file.size>12582912)throw Error();
        const url=URL.createObjectURL(file),img=new Image();
        try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
        if(id!==run)return;
        if(!img.width||img.width*img.height>52000000)throw Error();
        for(const width of [2000,1600,1200]){
          const canvas=document.createElement('canvas'),f=Math.min(1,width/Math.max(img.width,img.height));
          canvas.width=Math.max(1,Math.round(img.width*f));canvas.height=Math.max(1,Math.round(img.height*f));
          const g=canvas.getContext('2d');g.fillStyle='white';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(img,0,0,canvas.width,canvas.height);
          const src=canvas.toDataURL('image/jpeg',.89);
          if(src.length<1900000){photo=src.split(',')[1];$('img').src=src;$('img').hidden=false;break}
        }
        if(!photo)throw Error();
        $('#n-read').disabled=!ctx.snapshot().user||!navigator.onLine;
        if($('#n-read').disabled)$('output').textContent=T('AI-д интернэт болон нэвтрэлт хэрэгтэй. Мөрөө гараар нэмж болно.','Sign in online to use AI. You can enter rows manually.');
      }catch{if(id===run)$('output').textContent=T('Зургийг нээсэнгүй. 12 МБ хүртэлх зураг сонгоорой.','Choose a readable photo up to 12 MB.')}
    }
    async function scan(){
      const id=++run;controller=new AbortController();
      const timeout=setTimeout(()=>{if(id===run)controller?.abort()},32000);
      $('#n-read').disabled=true;check();$('output').textContent=T('Уншиж байна…','Reading…');
      try{
        const token=await ctx.snapshot().user.getIdToken();
        if(id!==run)return;
        const response=await fetch('/api/timetable',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({image:photo}),signal:controller.signal});
        if(!response.ok)throw Error();
        const result=await response.json();if(id!==run)return;
        if(rows.length+result.rows.length>49)throw Error();
        rows.push(...result.rows);$('output').textContent=result.rows.length?T('Мөр бүрийг шалгана уу.','Review each row.'):T('Хичээл танигдсангүй.','No classes found.');
      }catch{if(id===run)$('output').textContent=T('Таних боломжгүй байна. Дахин оролдоно уу.','Unable to read. Retry or enter manually.')}
      finally{clearTimeout(timeout);if(id===run){controller=null;$('#n-read').disabled=false;render()}}
    }
    d.onclose=()=>{run++;controller?.abort();controller=null;photo='';rows=[];d.replaceChildren()};
    d.oninput=e=>{
      const el=e.target,k=el.dataset.k;if(!k)return;
      const r=rows[+el.closest('fieldset').dataset.i];
      if(k==='review')r.uncertain=!el.checked;
      else r[k]=el.type==='checkbox'?el.checked:el.tagName==='SELECT'?+el.value:el.value;
      if(k==='period'&&r.period&&!r.start&&!r.end){
        const period=periods[r.period-1];
        for(const key of ['start','end'])el.closest('fieldset').querySelector('[data-k="'+key+'"]').value=r[key]=period[key];
      }
      check();
    };
    d.onclick=e=>{
      if(e.target.dataset.drop!=null){rows.splice(+e.target.dataset.drop,1);render()}
    };
    document.getElementById('importTable').onclick=()=>{
      actor=ctx.snapshot().user?.uid;
      d.innerHTML=`<div class="n-row"><h3>${T('Хуваарь оруулах','Import timetable')}</h3><button id="n-cancel">${T('Цуцлах','Cancel')}</button></div>
      <p>${T('«Таниулах» дарахад зураг Gemini рүү илгээгдэнэ. Хадгалахаас өмнө шалгаарай.','Recognize sends this image to Gemini. Review before saving.')}</p>
      <button id="n-camera">${T('Камер','Camera')}</button><button id="n-photo">${T('Зураг сонгох','Choose photo')}</button>
      <input hidden type="file" accept="image/*" capture="environment"><input hidden type="file" accept="image/*"><img alt="" hidden>
      <button id="n-read" disabled>${T('Таниулах','Recognize')}</button><output role="status"></output><div id="n-rows"></div>
      <button id="n-add">+ ${T('Мөр нэмэх','Add row')}</button><button id="n-save" disabled>${T('Баталгаажуулж нэмэх','Confirm and add')}</button>`;
      d.querySelectorAll('input[type=file]').forEach((input,i)=>{
        $(i?'#n-photo':'#n-camera').onclick=()=>input.click();
        input.onchange=()=>{if(input.files[0])prepare(input.files[0]);input.value=''};
      });
      $('#n-cancel').onclick=()=>d.close();$('#n-read').onclick=scan;
      $('#n-add').onclick=()=>{if(rows.length<49){rows.push(blank());render()}};
      $('#n-save').onclick=()=>{
        check();if($('#n-save').disabled||actor!==ctx.snapshot().user?.uid)return;
        if(!confirm(T('Өмнөх хуваарийг хадгалж, шинэ хичээлүүдийг нэмэх үү?','Keep existing classes and add these lessons?')))return;
        ctx.addClasses(rows.map(r=>({...r,id:ctx.uid('class'),days:[r.day],subject:r.subject.trim(),reminder:true,updatedAt:Date.now()})));
        d.close();ctx.toast(T('Хичээл нэмэгдлээ','Classes added'));
      };
      d.showModal();
    };
  }
  return {init};
})();
