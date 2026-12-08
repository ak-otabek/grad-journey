import {english} from './i18n.mjs';
const preview=(anchor,eye,look)=>({anchor,eye,look});
const historic='مخطط المنظمين التاريخي';
const pending='الموقع وساعات الخدمة يوم الحفل بانتظار تأكيد المنظمين.';
const facility=(id,category,title,detail,source,view,aliases='')=>({id,category,title,detail,source,preview:view,aliases});
const campus='دليل الحرم الجامعي · إمكانية الدخول يوم الحفل قيد التأكيد';
export const places=[
 facility('wc','دورات المياه','دورات المياه العامة',pending,'الدليل ومخطط الاستاد; اسأل فريق الإرشاد في الميدان.',null,'حمام حمامات wc restroom toilet'),
 facility('accessible-wc','دورات المياه','دورات المياه المهيّأة',pending+' اسأل عن المدخل والممر المهيأ.','الدليل ومخطط الاستاد',null,'حمام معاق wheelchair wc accessible'),
 facility('b36','البوابات والمخارج','البوابة الشرقية ٣','يدخل الخريجون والخريجات مع المجموعة بعد التجمع والفحص.',historic,preview([93.5,6.45,34],[126,1.76,52],[90,3.7,32]),'استاد البوابة 3 شرق'),
 facility('guest-1','البوابات والمخارج','البوابة الغربية ١','بوابة الضيوف من العائلات حسب الدليل التجريبي.',historic,null,'بوابة عائلات 1'),
 facility('guest-2','البوابات والمخارج','البوابة الشمالية ٢','بوابة الضيوف الأفراد حسب الدليل التجريبي.',historic,null,'بوابة أفراد 2'),
 facility('guest-4','الوصول المهيأ','البوابة الجنوبية ٤','للضيوف من ذوي الإعاقة مقابل موقف ٦٠ حسب المخطط. استفسر عن الممر المهيأ لدى الطاقم.',historic,null,'بوابة 4 مهيأ'),
 facility('exit-m','البوابات والمخارج','مخرج الخريجين','غرب الاستاد نحو مواقف مبنى ٦٠ وفق المخطط. انتظر إشارة المنظمين.',historic),
 facility('exit-f','البوابات والمخارج','مخرج الخريجات','شرق الاستاد نحو مواقف قرب مبنى ٥٤ وفق المخطط. انتظري إشارة المنظمين.',historic),
 facility('b54','التجمع واللقاء','مبنى ٥٤ · تجمع الخريجين','الحضور قبل الخامسة مساءً بالزي الكامل في السيناريو التجريبي.',historic,preview([119,5,81],[134,1.74,72],[119,3.5,81]),'B54 54'),
 facility('b60','التجمع واللقاء','مبنى ٦٠ · تجمع الخريجات','الحضور قبل الخامسة مساءً بالزي الكامل في السيناريو التجريبي.',historic,preview([67,4,70],[92,2,57],[67,4,70]),'B60 60'),
 facility('parking','المواقف','مواقف الاستاد ٥٤ و٥٩ و٦٠','اتبع توجيهات الأمن إلى الموقف المتاح. موقف ٦٠ بجوار البوابة الجنوبية على المخطط.',historic,preview([22,1.8,111],[104,55,151],[51,1,92]),'موقف 54 59 60 سيارة'),
 facility('bus','الحافلات','محطة ٣٠٣ ومواقف مدارس الجامعة','تحدد البيانات التجريبية محطة ٣٠٣ للخريجين ومواقف مدارس الجامعة للخريجات. حافلات السكن من ٣ إلى ٥ مساءً.', 'الدليل التقني ومخطط الحافلات',null,'شاتل نقل 303'),
 facility('water','مياه الشرب','مياه الشرب','تذكر وثيقة الحفل السابق الضيافة في مبنيي ٥٤ و٦٠ أثناء التجمع. موقع التعبئة العامة بانتظار التأكيد.','الوصف التاريخي ص. ٢',null,'ماء موية'),
 facility('prayer','الصلاة','جامع الصدّيق (١٢) وجامع الفاروق (٣١)','مرافق الحرم الجامعي. موقع الصلاة الأقرب المتاح أثناء الحفل بانتظار التأكيد.',campus,null,'مسجد مصلى'),
 facility('medical','الإسعافات الأولية','المركز الطبي الجامعي (٢٧)','مركز طبي جامعي. موقع إسعافات الحفل عند الاستاد بانتظار التأكيد.',campus,null,'طب صحة إسعاف'),
 facility('help','الاستعلامات','استعلامات الحفل وأمن الجامعة','اطلب المساعدة من المنظمين عند الوصول. نقطة الاستعلامات الخاصة بالحفل بانتظار التأكيد.', 'الدليل التقني والوصف التاريخي',null,'مساعدة توجيه أمن'),
];
const normalize=text=>String(text??'').toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f\u0670ـ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).trim();
const create=(tag,text,css)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(css)el.className=css;return el;};
export function renderFacilities(parent,{stop,profile,onPreview,previewAvailable=true}){
 const label=create('label','ابحث عن مرفق');label.htmlFor='facility-query';
 const input=create('input');input.id='facility-query';input.type='search';input.placeholder='دورات المياه، المواقف، الحافلات';
 const types=['الكل',...new Set(places.map(p=>p.category))];
 const filters=create('div','','filters');const list=create('div','','list');const count=create('p','','muted');
 count.setAttribute('aria-live','polite');
 let selected='الكل';
 const prioritized=stop.order>=8?[profile.gender==='أنثى'?'b60':'b54','b36','wc','accessible-wc']:['parking','bus','help'];
 const order=id=>prioritized.includes(id)?prioritized.indexOf(id):99;
 function render(){
  const q=normalize(input.value).split(/\s+/).filter(Boolean);
  const result=places.filter(p=>(selected==='الكل'||selected===p.category)&&q.every(t=>normalize([p.title,p.detail,p.aliases,p.category,english(p.title),english(p.detail),english(p.category)].join(' ')).includes(t))).sort((a,b)=>order(a.id)-order(b.id));
  count.textContent=result.length+' من المرافق';
  list.replaceChildren();
  for(const p of result){
   const item=create('details');item.append(create('summary',p.title),create('p',p.detail),create('p',p.source,'muted'));
   if(p.preview&&previewAvailable){const b=create('button','معاينة الموقع في الجولة','surface');b.addEventListener('click',()=>onPreview(p));item.append(b);}
   list.append(item);
  }
  if(!result.length)list.append(create('p','لا توجد نتائج مطابقة.','note'));
 }
 for(const type of types){
  const b=create('button',type);b.setAttribute('aria-pressed',String(type===selected));
  b.addEventListener('click',()=>{selected=type;for(const child of filters.children)child.setAttribute('aria-pressed',String(child===b));render();});filters.append(b);
 }
 parent.append(label,input,filters,count,list);
 input.addEventListener('input',render);render();
}
