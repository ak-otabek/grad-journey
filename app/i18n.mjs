// Local, reviewed Arabic/English copy. No translation service or network request.
let language='ar';
const copy=new Map();
const add=(ar,en)=>copy.set(ar,en);
const rows=[
['رحلة الخريج','Graduate Journey'],['جامعة الملك فهد للبترول والمعادن','King Fahd University of Petroleum & Minerals'],
['رحلة الخريج | KFUPM','Graduate Journey | KFUPM'],['انتقل إلى تعليمات المحطة','Skip to station instructions'],
['لتشغيل الجولة المحلية، فعّل JavaScript وافتح الرابط من خادم الجولة.','Enable JavaScript and open the local tour server address to run this tour.'],
['رحلة الخريج — فهرس المحطات','Graduate Journey — station index'],['المحطات والإعدادات','Stations and settings'],
['المرافق','Facilities'],['ملفي','My profile'],['أعد ضبط مشهد المحطة','Reset the station view'],['منظور المسار','Route view'],
['معلومات الوصول','Arrival information'],['الوجهة','Destination'],['نقطة التجمع','Assembly point'],['موعد التجمع التجريبي','Demo assembly deadline'],
['قبل ٥:٠٠ مساءً','Before 5:00 PM'],['أدوات المشهد','Scene controls'],['إعادة توجيه الكاميرا','Reorient the camera'],['قرّب المشهد','Zoom in'],['بعّد المشهد','Zoom out'],['نظرة من الأعلى','Overhead view'],
['الأقسام والمقاعد','Sections and seats'],['تعليمات المحطة','Station instructions'],['إعادة العرض','Replay'],
['محطات الجولة','Tour stations'],['معاينة إرشادية','Guided preview'],['بيانات تجريبية','Demo data'],['مرّر لمتابعة الجولة','Scroll to continue'],['التنقل في الجولة','Tour navigation'],['السابق','Previous'],['التالي','Next'],['إغلاق','Close'],
['استاد الجامعة','University stadium'],['الحرم الجامعي','University campus'],['العرض النصي','Text view'],['إنهاء الجولة','Finish tour'],['متابعة الجولة','Continue tour'],
['المكان','Location'],['الوقت','Time'],['ما تحضره','What to bring'],['تعيينك','Your assignment'],['تغطية الممر','Aisle coverage'],
['يوم الاستلام','Pickup day'],['ساعات الاستلام','Collection hours'],['البطاقة الجامعية','University ID'],['الخطوة التالية','Next step'],['مزيد من التفاصيل','More details'],
['حركة الكاميرا والخط المضيء معاينة مكانية. اتبع تعليمات الحفل واللوحات الميدانية.','The camera movement and illuminated line are a spatial preview. Follow ceremony instructions and signs on site.'],
['إلغاء التأكيد التجريبي','Undo demo confirmation'],['تأكيد الحضور (تجريبي)','Confirm attendance (demo)'],['عرض الأقسام والمقاعد التدريبية','Browse sections and practice seats'],['المرافق قرب هذه المحطة','Facilities near this station'],
['محطات رحلتك','Your journey stations'],['١١ محطة · التحضير والوصول والحفل','11 stations · Preparation, arrival and ceremony'],['الملف التجريبي','Demo profile'],['تظهر بياناتك داخل هذه الجولة','Your data appears within this local tour'],
['الاسم أو رقم الملف أو الكلية','Name, profile ID or college'],['استخدم هذا الملف','Use this profile'],['ابحث في الملفات التجريبية','Search demo profiles'],['اختر ملفًا','Choose a profile'],['الملفات مأخوذة من عيّنة المنظمين للتجربة.','Profiles are from the organizers’ demo sample.'],
['مخطط الجلوس التاريخي · الرموز تدريبية','Historical seating plan · Practice identifiers'],['جميع الأقسام','All sections'],['رمز الصف أو المقعد','Row or seat code'],['مزيد من المقاعد','More seats'],['معاينة القسم عن قرب','Preview this section'],['معاينة قسم','Section preview'],
['معاينة الكرسي التدريبي','Preview a practice chair'],['لا توجد مقاعد تطابق البحث.','No matching seats.'],['الممرات والأقسام التي تخدمها','Aisles and the sections they serve'],['القسم','Section'],['ابحث عن صف أو كرسي تدريبي','Search for a practice row or chair'],['الرجوع إلى تعييني','Return to my assignment'],['العودة إلى الجولة','Return to the tour'],
['معاينة من محطة الجولة','Preview from the current station'],['جارٍ تحميل دليل المرافق…','Loading the facilities directory…'],['معاينة مرفق','Facility preview'],['معاينة من الجولة','Tour preview'],['تعذّر تحميل دليل المرافق. حاول فتحه مرة أخرى.','The facilities directory could not load. Try opening it again.'],
['خيارات الجولة','Tour options'],['التنقل وطريقة العرض','Navigation and display'],['فهرس المحطات','Station index'],['حسب إعداد الجهاز','Use device setting'],['حركة مخفّضة','Reduced motion'],['حركة كاملة','Full motion'],['حسب دليل الفئة','Use the group guide'],['الحافلة','Shuttle'],['المشي','Walking'],['الحركة','Motion'],['التاريخ والوقت التجريبي · الرياض','Demo date and time · Riyadh'],['خيار التنقل','Transport option'],
['العودة إلى العرض ثلاثي الأبعاد','Return to the 3D view'],['العرض النصي والتعليمات','Text view and instructions'],['معاينة إرشادية محلية تعتمد على خطط تاريخية وملفات تجريبية.','A local guided preview based on historical plans and demo profiles.'],
['مبارك التخرّج','Congratulations on your graduation'],['اكتملت الجولة','Tour complete'],['انتهت معاينة رحلة الخريج','The Graduate Journey preview is complete'],['راجع مخرج مجموعتك وتعليمات العودة قبل المغادرة.','Check your group’s exit and return instructions before leaving.'],['تعليمات المغادرة','Departure instructions'],
['حالة التخرج','Graduation status'],['موعد الزي','Gown schedule'],['استلام الزي','Gown pickup'],['الدعوات','Invitations'],['البروفة','Rehearsal'],['المواقف','Parking'],['الحافلات','Shuttles'],['الطريق إلى البوابة','The route to the gate'],['الجلوس','Seating'],['الشهادة','Certificate'],['بعد الحفل','After the ceremony'],
['البوابة الشرقية ٣','East Gate 3'],['الاستاد الرياضي · مبنى ٣٦','Sports stadium · Building 36'],['البوابة ٣','Gate 3'],['منصة الحفل','Ceremony stage'],['الطرف الغربي','West side'],['مدخل الطلاب','Graduate entrance'],['المنصة الغربية','West stage'],['منطقة الجلوس','Seating area'],['كرسي تدريبي','Practice chair'],['مبنى ٦٠','Building 60'],['مبنى ٥٤','Building 54'],['مبنى ٦٨','Building 68'],
['نظرة على الحرم','Campus overview'],['الاستاد الرياضي','Sports stadium'],['حرم الجامعة · الظهران','University campus · Dhahran'],['محيط الاستاد','Stadium surroundings'],['نظرة على المواقف','Parking overview'],['محيط مواقف الاستاد','Stadium parking area'],['المخطط التاريخي','Historical plan'],
['بعد الفحص، ادخل مع مجموعتك واتبع توجيه المنظمين إلى أرض الاستاد.','After screening, enter with your group and follow the organizers’ directions to the stadium floor.'],
['مخطط الجلوس','Seating plan'],['تظهر أمامك كل مجموعات الجلوس. اتبع اللون المضيء نحو نطاق كليتك ثم تحقّق من مقعدك مع المنظمين.','All seating groups are shown. Follow the illuminated route to your college’s area, then confirm your seat with the organizers.'],
['ممر منطقة الجلوس','Seating area aisle'],['اتبع الممر المضيء إلى منطقة كليتك. اعرض رقم الصف والمقعد على المنظم عند وصولك.','Follow the illuminated aisle to your college’s area. Show the organizer your row and seat number when you arrive.'],
['مقعد تدريبي','Practice seat'],['منطقة مقعدك','Your seating area'],['يحدّد الرمز الكرسي في الرسم التدريبي. راجع بطاقة مقعدك الفعلي يوم الحفل.','The code identifies a chair in the practice drawing. Check your actual seat card on ceremony day.'],[' · راجع تعيينك عند الوصول إلى القسم.',' · Check your assignment on arrival at the section.'],
['بداية المسيرة','Procession start'],['جنوب شرق أرض الملعب','Southeast of the stadium floor'],['قوس المسيرة','Procession arch'],['الطرف الشمالي','North side'],['على المنصة','On the stage'],['مبارك تخرّجك','Congratulations, graduate'],['عند نداء اسمك، تقدّم إلى موضع تقديم الشهادة واتبع إشارة الطاقم.','When your name is called, approach the certificate presentation point and follow the crew’s signal.'],['مخرج الاستاد','Stadium exit'],['اتبع اللوحات وإشارة المنظمين','Follow signs and the organizers’ signal'],
['كلية الهندسة والفيزياء','College of Engineering and Physics'],['كلية الحوسبة والرياضيات','College of Computing and Mathematics'],['كلية إدارة الأعمال','College of Business Administration'],['كلية التصميم والبيئة المبنية','College of Design and Built Environment'],['كلية الكيمياء والمواد','College of Chemistry and Materials'],['كلية البترول وعلوم الأرض','College of Petroleum and Earth Sciences'],
['إدارة الأعمال','Business Administration'],['إدارة المشاريع الهندسية','Engineering Project Management'],['التخطيط الحضري','Urban Planning'],['التمويل','Finance'],['الجيوفيزياء','Geophysics'],['الجيولوجيا','Geology'],['الذكاء الاصطناعي','Artificial Intelligence'],['الرياضيات','Mathematics'],['العمارة','Architecture'],['الفيزياء','Physics'],['الكيمياء','Chemistry'],['المالية','Finance'],['الهندسة الكهربائية','Electrical Engineering'],['الهندسة الكيميائية','Chemical Engineering'],['الهندسة المدنية','Civil Engineering'],['الهندسة الميكانيكية','Mechanical Engineering'],['علوم الأرض','Earth Sciences'],['علوم الحاسب','Computer Science'],['نظم المعلومات الإدارية','Management Information Systems'],['هندسة البترول','Petroleum Engineering'],['هندسة البرمجيات','Software Engineering'],['هندسة الحاسب','Computer Engineering'],['هندسة المواد','Materials Engineering'],
['البترول وعلوم الأرض','Petroleum and Earth Sciences'],['الكيميائيات والمواد','Chemicals and Materials'],['التصاميم والبيئة المبنية','Design and Built Environment'],['كلية الأعمال','College of Business'],['الحوسبة والرياضيات','Computing and Mathematics'],['الهندسة والفيزياء','Engineering and Physics'],
['بكالوريوس','Bachelor’s'],['ماجستير','Master’s'],['دكتوراه','Doctorate'],['الخريجات دراسات عليا','Women · Graduate studies'],['الخريجات بكالوريوس','Women · Bachelor’s'],['خريجات البكالوريوس','Women · Bachelor’s'],['خريجات الدراسات العليا','Women · Graduate studies'],['الخريجون','Men graduates'],
['الربط بين التخصيص التجريبي ورقم المقعد على خريطة ميدانية غير متاح.','A mapping between the demo assignment and the actual chair on a site seating map is unavailable.'],
['مخطط المنظمين التاريخي','Historical organizer plan'],['الموقع وساعات الخدمة يوم الحفل بانتظار تأكيد المنظمين.','The location and ceremony-day service hours await the organizers’ confirmation.'],['دليل الحرم الجامعي · إمكانية الدخول يوم الحفل قيد التأكيد','Campus guide · Ceremony-day access awaits confirmation'],
['دورات المياه','Restrooms'],['دورات المياه العامة','Public restrooms'],['الدليل ومخطط الاستاد; اسأل فريق الإرشاد في الميدان.','Guide and stadium plan; ask the guidance team on site.'],['دورات المياه المهيّأة','Accessible restrooms'],[' اسأل عن المدخل والممر المهيأ.',' Ask about the accessible entrance and route.'],['الدليل ومخطط الاستاد','Guide and stadium plan'],
['البوابات والمخارج','Gates and exits'],['يدخل الخريجون والخريجات مع المجموعة بعد التجمع والفحص.','Graduates enter with their group after assembly and screening.'],['البوابة الغربية ١','West Gate 1'],['بوابة الضيوف من العائلات حسب الدليل التجريبي.','Family guests’ gate according to the demo guide.'],['البوابة الشمالية ٢','North Gate 2'],['بوابة الضيوف الأفراد حسب الدليل التجريبي.','Individual guests’ gate according to the demo guide.'],['الوصول المهيأ','Accessible access'],['البوابة الجنوبية ٤','South Gate 4'],
['للضيوف من ذوي الإعاقة مقابل موقف ٦٠ حسب المخطط. استفسر عن الممر المهيأ لدى الطاقم.','For guests with disabilities, opposite parking 60 on the plan. Ask the crew about the accessible route.'],['مخرج الخريجين','Men graduates’ exit'],['غرب الاستاد نحو مواقف مبنى ٦٠ وفق المخطط. انتظر إشارة المنظمين.','West of the stadium toward Building 60 parking, according to the plan. Wait for the organizers’ signal.'],['مخرج الخريجات','Women graduates’ exit'],['شرق الاستاد نحو مواقف قرب مبنى ٥٤ وفق المخطط. انتظري إشارة المنظمين.','East of the stadium toward parking near Building 54, according to the plan. Wait for the organizers’ signal.'],
['التجمع واللقاء','Assembly and meeting'],['مبنى ٥٤ · تجمع الخريجين','Building 54 · Men’s assembly'],['الحضور قبل الخامسة مساءً بالزي الكامل في السيناريو التجريبي.','Arrive before 5:00 PM in full graduation attire in the demo scenario.'],['مبنى ٦٠ · تجمع الخريجات','Building 60 · Women’s assembly'],['مواقف الاستاد ٥٤ و٥٩ و٦٠','Stadium parking 54, 59 and 60'],['اتبع توجيهات الأمن إلى الموقف المتاح. موقف ٦٠ بجوار البوابة الجنوبية على المخطط.','Follow security directions to available parking. Parking 60 is beside the south gate on the plan.'],
['محطة ٣٠٣ ومواقف مدارس الجامعة','Stop 303 and University Schools parking'],['تحدد البيانات التجريبية محطة ٣٠٣ للخريجين ومواقف مدارس الجامعة للخريجات. حافلات السكن من ٣ إلى ٥ مساءً.','Demo data assigns Stop 303 to men and University Schools parking to women. Residential shuttles run from 3:00 to 5:00 PM.'],['الدليل التقني ومخطط الحافلات','Technical guide and shuttle plan'],
['مياه الشرب','Drinking water'],['تذكر وثيقة الحفل السابق الضيافة في مبنيي ٥٤ و٦٠ أثناء التجمع. موقع التعبئة العامة بانتظار التأكيد.','The previous ceremony document mentions refreshments in Buildings 54 and 60 during assembly. Public refill locations await confirmation.'],['الوصف التاريخي ص. ٢','Historical description, p. 2'],['الصلاة','Prayer'],['جامع الصدّيق (١٢) وجامع الفاروق (٣١)','Al-Siddiq Mosque (12) and Al-Farooq Mosque (31)'],['مرافق الحرم الجامعي. موقع الصلاة الأقرب المتاح أثناء الحفل بانتظار التأكيد.','Campus facilities. The closest available prayer location during the ceremony awaits confirmation.'],
['الإسعافات الأولية','First aid'],['المركز الطبي الجامعي (٢٧)','University Medical Center (27)'],['مركز طبي جامعي. موقع إسعافات الحفل عند الاستاد بانتظار التأكيد.','Campus medical center. The ceremony first-aid location at the stadium awaits confirmation.'],['الاستعلامات','Information'],['استعلامات الحفل وأمن الجامعة','Ceremony information and University Security'],['اطلب المساعدة من المنظمين عند الوصول. نقطة الاستعلامات الخاصة بالحفل بانتظار التأكيد.','Ask the organizers for help on arrival. The ceremony information point awaits confirmation.'],['الدليل التقني والوصف التاريخي','Technical guide and historical description'],
['ابحث عن مرفق','Search for a facility'],['دورات المياه، المواقف، الحافلات','Restrooms, parking, shuttles'],['الكل','All'],['معاينة الموقع في الجولة','Preview location in the tour'],['لا توجد نتائج مطابقة.','No matching results.'],
['الممر الفاصل الأول للخريجين','First men’s dividing aisle'],['الممر الفاصل الثاني للخريجين','Second men’s dividing aisle'],['الممر الجامع الشرقي للخريجين','Men’s east collector aisle'],['الفاصل بين أقسام الخريجات','Divider between women’s sections'],['الممر الجامع الشرقي للخريجات','Women’s east collector aisle'],['الممر الجنوبي إلى محيط الملعب','South aisle to the field perimeter'],['اتجاه المدخل الخارجي نحو الملعب','Outer entrance direction toward the field'],['إشارة خروج الخريجين في المخطط التاريخي','Men’s exit cue on the historical plan'],['إشارة خروج الخريجات في المخطط التاريخي','Women’s exit cue on the historical plan'],
['لا يجاور صفاً مرسوماً عند هذا الامتداد','No drawn row adjoins this segment'],['مدخل باتجاه نطاقات الخريجين والخريجات','Entrance toward the men’s and women’s areas'],
['البوابة الشرقية (3)','East Gate (3)'],['المخرج المخصص لمجموعتك بحسب اللوحات','Your group’s exit as indicated by signs'],['محطة 303','Stop 303'],['مواقف مدارس الجامعة','University Schools parking'],['محطة 303 للخريجين أو مواقف مدارس الجامعة للخريجات','Stop 303 for men or University Schools parking for women'],['P71 للطلاب الساكنين خارج الجامعة','P71 for men living off campus'],['P1 للطالبات الساكنات خارج الجامعة','P1 for women living off campus'],['قبل الحفل','Before the ceremony'],['البروفة والوصول','Rehearsal and arrival'],['داخل الاستاد وبعده','Inside the stadium and beyond'],
];
for(const pair of rows)add(...pair);
const phrases=rows.filter(([a])=>a.length>3).sort((a,b)=>b[0].length-a[0].length);
const digits=s=>s.replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
const fragments=[
['تعليمات المحطة · ','Station instructions · '],['محطة اليوم التجريبي · ','Demo day’s station · '],['تعيينك التجريبي · ','Your demo assignment · '],['ملفي · ','My profile · '],
['المحطة ','Station '],['، المحطة ', ', station '],[' من ',' of '],[' من المرافق',' facilities'],
['ممر الخريجين ','Men’s aisle '],['ممر الخريجات ','Women’s aisle '],[' · الجزء ',' · segment '],['الغربي','west'],['الأوسط','middle'],['الشرقي','east'],['الأول','first'],['الثاني','second'],['الثالث','third'],['الرابع','fourth'],['الخامس','fifth'],['السادس','sixth'],
['صف ','Row '],['مقعد ','Seat '],['ممر ','Aisle '],['مبنى ','Building '],['، غرفة ', ', room '],['ممرات ','Aisles '],
[' صف',' rows'],['الصف التدريبي ','Practice row '],['اتجاه عام لخروج ','General exit direction for '],['الخريجات','Women graduates'],
];
export const getLanguage=()=>language;
export function registerTranslation(ar,en){if(typeof ar==='string'&&typeof en==='string'&&ar!==en)add(ar,en);else if(ar&&en&&typeof ar==='object'&&typeof en==='object')for(const k of Object.keys(ar))registerTranslation(ar[k],en[k]);}
export function english(value){
 const s=String(value??'');if(copy.has(s))return copy.get(s);
 const leading=s.match(/^\s*/)[0],trailing=s.match(/\s*$/)[0],trim=s.trim();
 if(copy.has(trim))return leading+copy.get(trim)+trailing;
 let out=s;
 // Full phrases and institution names must be replaced before grammar fragments.
 for(const [a,b] of phrases)if(out.includes(a))out=out.split(a).join(b);
 for(const [a,b] of fragments)out=out.split(a).join(b);
 return digits(out);
}
export const translate=value=>language==='en'?english(value):String(value??'');
export function searchArabic(value){
 let result=String(value??'');
 const colleges=[['engineering','CEP'],['physics','CEP'],['computing','CCM'],['mathematics','CCM'],['business','KBS'],['design','CDB'],['built environment','CDB'],['chemistry','CCH'],['chemicals','CCH'],['materials','CCH'],['petroleum','CPG'],['earth','CPG']];
 for(const [word,code] of colleges)if(result.toLowerCase().includes(word))return code;
 return result;
}

// Keep canonical source text beside each DOM node, so language changes do not
// rebuild forms, disturb focus or lose search/filter/practice state.
const textSources=new WeakMap(),attrSources=new WeakMap();
const attrs=['aria-label','title','placeholder'];
let observer,onTranslated=()=>{};
function translatedValue(map,key,actual){
 let record=map.get(key);
 if(!record||actual!==record.rendered)record={source:actual,rendered:actual};
 const value=translate(record.source);record.rendered=value;map.set(key,record);return value;
}
export function localizeDOM(root=document){
 let changed=false;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement?.closest('script,style,[data-no-translate]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
 while(walker.nextNode()){
  const n=walker.currentNode,v=translatedValue(textSources,n,n.data);if(n.data!==v){n.data=v;changed=true;}
 }
 for(const el of root.querySelectorAll?.('[aria-label],[title],[placeholder]')??[]){
  let map=attrSources.get(el);if(!map){map=new Map();attrSources.set(el,map);}
  for(const a of attrs)if(el.hasAttribute(a)){const old=el.getAttribute(a),v=translatedValue(map,a,old);if(old!==v){el.setAttribute(a,v);changed=true;}}
 }
 if(changed)onTranslated();
}
export function startLocalization(callback){
 onTranslated=callback??(()=>{});localizeDOM();
 observer=new MutationObserver(()=>localizeDOM());
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
}
export function setLanguage(value){
 language=value==='en'?'en':'ar';document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';
 localizeDOM();document.title=language==='en'?'Graduate Journey | KFUPM':'رحلة الخريج | KFUPM';
 document.dispatchEvent(new CustomEvent('journeylanguagechange',{detail:{language}}));
}
export function untranslatedDOM(){
 const result=[];const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){const n=walker.currentNode;if(/[\u0600-\u06ff]/.test(n.data)&&!n.parentElement?.closest('script,style,[data-no-translate]'))result.push(n.data);}
 return [...new Set(result)];
}
