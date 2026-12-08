export const DEFAULT_PROFILE_ID = 'G57-0034';
export const SPOTLIGHT_PROFILE_ID = 'G57-0001';
export const DEFAULT_DEMO_NOW = '2027-04-15T15:30';
export const RIYADH = 'Asia/Riyadh';

const DEMO_META = {
  ceremony: { date: '2027-04-15', start: '20:00', end: '22:30' },
  rehearsal: { date: '2027-04-14', start: '20:30', end: '22:30' }
};
const DEFAULT_ASSEMBLY = { male: 'مبنى 54 (B54)', female: 'مبنى 60 (B60)' };
const ASSEMBLY_DEADLINE = '17:00';
const GUEST_DEADLINE = '19:00';
const EMPTY_BRING = 'لم تحدد تعليمات هذه المحطة مستندات أو أغراضًا إضافية.';
const UNRESOLVED_PROFILE = 'اختر ملفًا تجريبيًا لعرض التعيين. التحقق من الأهلية الفعلية يتم لدى الجامعة.';
const SEAT_PRECISION = 'رمز القسم والصف والمقعد من الملف التجريبي. المخطط التاريخي يحدد منطقة الجلوس، والمطابقة بين رقم المقعد والكرسي الفعلي غير متوفرة.';
const REHEARSAL_PLACE = 'نقطة تجمع البروفة بانتظار إعلان المنظمين.';
const DEMO_UPDATE = {
  id: 'rehearsal-location',
  stationId: 'rehearsal',
  title: 'تحديث محاكاة',
  text: 'ترقّب إعلان نقطة تجمع البروفة قبل التوجه. يبقى موعد البروفة التجريبي كما هو.'
};

const riyadhParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: RIYADH, calendar: 'gregory', numberingSystem: 'latn',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const arabicDay = new Intl.DateTimeFormat('ar-SA', {
  timeZone: RIYADH, calendar: 'gregory', day: 'numeric', month: 'long'
});
const arabicAppointmentDay = new Intl.DateTimeFormat('ar-SA', {
  timeZone: RIYADH, calendar: 'gregory', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
});
const arabicTime = new Intl.DateTimeFormat('ar-SA', {
  timeZone: RIYADH, hour: 'numeric', minute: '2-digit', hourCycle: 'h12'
});
const arabicNumber = new Intl.NumberFormat('ar-SA');
const localMinute = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const ltr = value => `\u2066${value}\u2069`;
const n = value => arabicNumber.format(value);
const minuteOn = (day, time) => `${day}T${time}`;
const readTime = time => arabicTime.format(new Date(`2000-01-01T${time}:00+03:00`));
const before = time => `قبل ${readTime(time)}`;
const dayAndTime = (day, time) => `${formatDemoDate(day)}، ${readTime(time)}`;

const COLLEGES = {
  CEP: 'كلية الهندسة والفيزياء',
  CCM: 'كلية الحوسبة والرياضيات',
  KBS: 'كلية إدارة الأعمال',
  CDB: 'كلية التصميم والبيئة المبنية',
  CCH: 'كلية الكيمياء والمواد',
  CPG: 'كلية البترول وعلوم الأرض'
};
const FORMATIONS = {
  'الخريجون': ['CEP', 'CCM', 'KBS', 'CDB', 'CCH', 'CPG'],
  'الخريجات دراسات عليا': ['CCM', 'CCH', 'CDB', 'KBS', 'CEP', 'CPG'],
  'الخريجات بكالوريوس': ['CCM', 'CEP', 'CCH', 'KBS', 'CPG', 'CDB']
};
const STATION_SOURCES = {
  'graduation-status': ['T-03', 'T-07', 'G-16', 'G-17', 'J'],
  'gown-schedule': ['G-14', 'G-16', 'J', 'P'],
  'gown-pickup': ['G-14', 'G-16', 'J', 'P'],
  invitations: ['G-16', 'G-18', 'Z-16', 'H-2', 'J', 'P'],
  rehearsal: ['G-16', 'Z-16', 'J', 'P'],
  parking: ['G-16', 'G-19', 'G-20', 'G-21', 'G-22', 'A1', 'A7', 'J'],
  buses: ['G-16', 'G-22', 'G-23', 'B-1', 'H-2', 'J'],
  gate: ['G-18', 'G-19', 'H-2', 'A1', 'P'],
  seating: ['T-05', 'G-08', 'G-09', 'G-14', 'G-15', 'S-1', 'P'],
  certificate: ['T-05', 'G-10', 'G-11', 'G-12', 'H-3', 'A3', 'A4', 'A5', 'P'],
  after: ['G-16', 'G-18', 'G-19', 'H-3', 'H-4', 'A1', 'P']
};

/** Browser loader. Pass a replacement fetch function for local tests. */
export async function loadJourneyData(fetchData = globalThis.fetch) {
  const read = async file => {
    const response = await fetchData(new URL(`./assets/${file}`, import.meta.url));
    if (!response.ok) throw new Error(`Journey data unavailable (${response.status}): ${file}`);
    return response.json();
  };
  const [{ stations, meta }, profiles] = await Promise.all([read('stations.json'), read('graduate-fixtures.json')]);
  return { stations, profiles, meta };
}

export function formatDemoDate(day) {
  return day ? arabicDay.format(new Date(`${day}T12:00:00+03:00`)) : 'بانتظار التحديد';
}

/** Resolve a real instant or a Riyadh local YYYY-MM-DDTHH:mm string to the local minute. */
export function toRiyadhMinute(value = new Date()) {
  if (typeof value === 'string' && localMinute.test(value)) {
    const instant = new Date(`${value}:00+03:00`);
    if (Number.isFinite(+instant) && toRiyadhMinute(instant) === value) return value;
    return null;
  }
  if (!(value instanceof Date) && typeof value !== 'number' &&
      (typeof value !== 'string' || !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value))) return null;
  const instant = new Date(value);
  if (!Number.isFinite(+instant)) return null;
  const p = Object.fromEntries(riyadhParts.formatToParts(instant).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Optional context is local demo state. Setting now/viewed/arrived/update never implies another state. */
export function normalizeContext(input = {}) {
  const mode = input.mode === 'live' ? 'live' : 'demo';
  const fallback = mode === 'live' ? toRiyadhMinute() : DEFAULT_DEMO_NOW;
  return {
    ...input,
    mode,
    now: toRiyadhMinute(input.now ?? fallback) ?? fallback,
    arrived: input.arrived === true,
    update: input.update === true,
    viewed: new Set(input.viewed ?? []),
    completed: new Set(input.completed ?? []),
    transport: input.transport ?? null,
    residence: input.residence ?? null,
    accessibleParking: input.accessibleParking === true,
    meta: {
      ceremony: { ...DEMO_META.ceremony, ...input.meta?.ceremony },
      rehearsal: { ...DEMO_META.rehearsal, ...input.meta?.rehearsal }
    }
  };
}

/** Returns the displayed clock and the simulated ceremony state for its Riyadh minute. */
export function describeClock(value = {}) {
  const input = (value instanceof Date || typeof value !== 'object') ? { now: value } : value;
  const ctx = normalizeContext(input);
  const [day, time] = ctx.now.split('T');
  const ceremony = ctx.meta.ceremony;
  const start = minuteOn(ceremony.date, ceremony.start);
  const end = minuteOn(ceremony.date, ceremony.end);
  const state = ctx.now < start ? 'upcoming' : ctx.now < end ? 'in-progress' : 'ended';
  const delta = Math.max(0, (Date.parse(`${start}:00+03:00`) - Date.parse(`${ctx.now}:00+03:00`)) / 60000);
  const duration = [Math.floor(delta / 1440), Math.floor(delta % 1440 / 60), delta % 60];
  return {
    mode: ctx.mode, minute: ctx.now, day, time, state, ceremonyState: state, countdownMinutes: delta,
    label: ctx.mode === 'live' ? 'الوقت الحالي في الرياض · المواعيد تجريبية' : 'وقت المحاكاة · الرياض',
    dateLabel: dayAndTime(day, time),
    ceremonyLabel: state === 'upcoming' ? 'الوقت المتبقي للحفل التجريبي' : state === 'in-progress' ? 'الحفل جارٍ في المحاكاة' : 'انتهى الحفل في المحاكاة',
    countdownLabel: state === 'upcoming' ? `${n(duration[0])} يوم · ${n(duration[1])} ساعة · ${n(duration[2])} دقيقة` : null
  };
}

const profileGroup = p => p?.gender === 'أنثى' ? 'female' : p?.gender === 'ذكر' ? 'male' : null;
const profileTitle = p => p ? `${p.name} · ${p.college} · ${p.degree}` : UNRESOLVED_PROFILE;
const assemblyPlace = p => p?.gathering_point ?? DEFAULT_ASSEMBLY[profileGroup(p)] ?? 'مبنى 54 للخريجين ومبنى 60 للخريجات';
const graduateGate = p => p?.stadium_gate ?? 'البوابة الشرقية (3)';
const graduateExit = p => p?.stadium_exit ?? 'المخرج المخصص لمجموعتك بحسب اللوحات';
const historicalGownHours = { male: ['08:30', '17:00'], female: ['09:00', '16:00'] };
const pendingGown = 'بانتظار تأكيد المنظمين';

/** The pickup station supplies the room and ID requirement; schedule supplies each group's hours. */
export function gownAssignment(station, profile, { gownSchedule, gownPickup } = {}) {
  const group = profileGroup(profile);
  const schedule = station.id === 'gown-schedule' ? station : gownSchedule;
  const pickup = station.id === 'gown-pickup' ? station : gownPickup;
  const window = schedule?.[group]?.window ?? '';
  const digits = window.replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit));
  const hours = Array.from(digits.matchAll(/\b(\d{1,2}):(\d{2})\s*(صباح|مساء)/gu), ([,hour,minute,period]) => {
    const converted = Number(hour) % 12 + (period === 'مساء' ? 12 : 0);
    return String(converted).padStart(2,'0') + ':' + minute;
  });
  return {
    day: profile?.gown_pickup_date,
    location: profile?.gown_pickup_location || pickup?.[group]?.location || null,
    hours: !schedule ? historicalGownHours[group] : hours.length === 2 ? hours : null,
    bring: pickup?.bring ?? ['البطاقة الجامعية']
  };
}
const seatLine = p => p?.seat_zone
  ? `${p.college}، ${p.degree} · المنطقة ${ltr(p.seat_zone)} · الصف ${n(p.seat_row)} · المقعد ${n(p.seat_number)}.`
  : UNRESOLVED_PROFILE;

export function describeFormation(profile) {
  const group = profile?.march_group;
  const order = profile?.college_order_in_march;
  const formation = FORMATIONS[group];
  if (!formation || !Number.isInteger(order) || order < 1 || order > formation.length) return null;
  return {
    group, order, before: COLLEGES[formation[order - 2]] ?? null, after: COLLEGES[formation[order]] ?? null
  };
}

function marchLine(p) {
  const place = describeFormation(p);
  if (!place) return UNRESOLVED_PROFILE;
  const leading = place.before ? `قبل كليتك ${place.before}` : 'كليتك أول الكليات في المجموعة';
  const following = place.after ? `وبعدها ${place.after}` : 'وكليتك آخر الكليات في المجموعة';
  return `${p.college} · ${place.group} · ترتيب الكلية ${n(place.order)} من ٦. ${leading}، ${following}.`;
}

function attendanceTime(s) {
  const [day, time] = s.next_deadline.at.split('T');
  return `آخر موعد في المحاكاة ${dayAndTime(day, time)}.`;
}

function gownFacts(s, p, c) {
  const assignment = gownAssignment(s, p, c);
  const date = assignment.day ? arabicAppointmentDay.format(new Date(`${assignment.day}T12:00:00+03:00`)) : pendingGown;
  const hours = assignment.hours ? assignment.hours.map(hour =>
    readTime(hour).replace(/ ص$/, ' صباحًا').replace(/ م$/, ' مساءً')).join(' إلى ') : pendingGown;
  return {
    date, hours, when: `${date}، ${hours}.`,
    where: assignment.location || pendingGown,
    bring: assignment.bring.join('، ') || EMPTY_BRING
  };
}

const stationContent = {
  'graduation-status'(s, p) {
    return {
      action: 'راجع اسمك وكليتك ودرجتك في القائمة، ثم راجع خطوات تأكيد الحضور واستبيان المقاس وعدد الضيوف.',
      where: 'إلكترونيًا. إجراءات الحفل الفعلية عبر القنوات الرسمية للجامعة.',
      when: attendanceTime(s),
      personal: profileTitle(p),
      next: 'راجع يوم استلام الزي المخصص لك.',
      notice: ['هذه الخطوات للتدريب. لا يُرسل منها تأكيد حضور أو استبيان إلى الجامعة.']
    };
  },
  'gown-schedule'(s, p, c) {
    return {
      ...gownFacts(s, p, c),
      action: 'استلم زي التخرج في يومك المخصص. إذا كنت خارج المنطقة الشرقية، انتظر تنسيق المنظمين.',
      personal: profileTitle(p),
      next: 'انتقل إلى محطة استلام الزي لمراجعة المقاس والزي المعتمد.'
    };
  },
  'gown-pickup'(s, p, c) {
    const group = s[profileGroup(p)];
    return {
      action: 'استلم زي التخرج في الموعد المخصص وتحقق من المقاس. راجع متطلبات الزي قبل يوم الحفل.',
      ...gownFacts(s, p, c),
      personal: profileTitle(p),
      next: 'راجع طريقة مشاركة الدعوات وقواعد دخول الضيوف.',
      steps: [...s.steps, ...(group ? [`الزي المعتمد: ${group.dress_code}`, `غير مسموح: ${group.not_allowed.join('، ')}.`] : [])],
      notice: [s.note]
    };
  },
  invitations(s, p, c) {
    const { rehearsal, ceremony } = c.meta;
    return {
      action: 'تحقق من بريدك الجامعي وواتساب. كل دعوة إلكترونية لضيف واحد عمره ثماني سنوات فأكثر.',
      where: 'البريد الجامعي وواتساب. يبرز كل ضيف دعوته الإلكترونية عند الدخول.',
      when: `تحقق قبل الحفل. على الضيوف دخول الاستاد ${before(GUEST_DEADLINE)} يوم ${formatDemoDate(ceremony.date)}.`,
      bring: 'دعوة إلكترونية مستقلة لكل ضيف، حتى عند مشاركة السيارة.',
      personal: p ? `عدد الدعوات في ملفك التجريبي ${n(p.guest_tickets)}. العدد الأساسي في الدليل دعوتان.` : UNRESOLVED_PROFILE,
      next: `راجع البروفة يوم ${dayAndTime(rehearsal.date, rehearsal.start)}.`,
      steps: [...s.rules, 'تصف تعليمات البروفة أهلية الحاضر لدعوة مجانية إضافية. يُراجع الاستحقاق لدى المنظمين.'],
      notice: ['عدد الملف التجريبي يوضح التخصيص في المثال فقط. راجع بريدك الفعلي للتحقق من وصول الدعوات.']
    };
  },
  rehearsal(s, p, c) {
    const r = c.meta.rehearsal;
    return {
      action: 'احضر البروفة وتدرّب على الاصطفاف مع كليتك. اعرف من المنظمين أين تقف ومتى تبدأ الحركة.',
      where: REHEARSAL_PLACE,
      when: `${formatDemoDate(p?.rehearsal_date ?? r.date)}، ${readTime(r.start)} إلى ${readTime(r.end)}.`,
      personal: marchLine(p),
      next: `خطط للوصول إلى ${assemblyPlace(p)} ${before(ASSEMBLY_DEADLINE)} يوم الحفل.`,
      steps: [...s.steps, 'تصف تعليمات البروفة أهلية الحاضر لدعوة مجانية إضافية.'],
      notice: c.update ? [DEMO_UPDATE.text] : []
    };
  },
  parking(s, p, c) {
    const group = s[profileGroup(p)];
    const parking = c.accessibleParking ? 'اطلب من أمن الجامعة موقف ذوي الإعاقة عند الوصول.'
      : c.residence === 'off-campus' && group ? `الفئة المختارة: ${group.parking}.`
      : 'حدّد فئتك مع أمن الجامعة. بيانات الخريج التجريبية لا تحدد السكن أو موقفًا شخصيًا.';
    return {
      action: 'اتبع لوحات أمن الجامعة إلى موقف فئتك. يوضح دليل الحفل توفير عربات لكبار السن من مواقف الضيوف.',
      where: 'المواقف 54 و59 و60 قريبة من الاستاد حسب المخطط التاريخي. اتبع توجيهات الأمن إلى الموقف المتاح.',
      when: `خطط للوقوف والمشي أو النقل لتصل إلى نقطة التجمع ${before(ASSEMBLY_DEADLINE)} يوم ${formatDemoDate(c.meta.ceremony.date)}.`,
      bring: c.accessibleParking ? 'المستندات الداعمة عند استخدام موقف ذوي الإعاقة.' : 'المستندات الداعمة إذا احتجت إلى موقف ذوي الإعاقة.',
      personal: parking,
      next: `راجع نقطة ركوب الحافلة لفئتك أو اتبع إرشادات المشاة إلى ${assemblyPlace(p)}.`,
      notice: c.residence === 'off-campus' && profileGroup(p) === 'female' ?
        ['يظهر P1 للطالبات خارج السكن في بيانات التجربة، وتصفه خريطة سابقة بأنه للعائلات. تحقق من تخصيصه قبل التوجه.'] : []
    };
  },
  buses(s, p, c) {
    const pickup = s[profileGroup(p)]?.pickup ?? 'محطة 303 للخريجين أو مواقف مدارس الجامعة للخريجات';
    const boarding = c.transport === 'walk' ? `اخترت المشي. اتبع المسار الموقّع واسأل عن مدخل ${assemblyPlace(p)}.`
      : `نقطة الركوب حسب بيانات التجربة: ${pickup}.`;
    return {
      action: 'تحقق من محطة فئتك لدى المنظمين. إذا اخترت المشي، اتبع المسار الذي تحدده لوحات الموقع.',
      where: `${pickup} بحسب الفئة في التجربة. وُصفت نقطة نزول الضيوف في الحفل السابق بجوار مبنى 60.`,
      when: `حافلات السكن من ٣:٠٠ إلى ٥:٠٠ مساءً وفق الدليل. تحقّق من مواعيد الخطوط الأخرى، واترك وقتًا للتجمع ${before(ASSEMBLY_DEADLINE)}.`,
      personal: boarding,
      next: `اذهب إلى ${assemblyPlace(p)} أولًا، ثم ادخل الاستاد مع مجموعتك من ${graduateGate(p)}.`,
      notice: c.mode === 'demo' && c.now >= minuteOn(c.meta.ceremony.date, ASSEMBLY_DEADLINE)
        ? ['انتهت نافذة حافلات السكن في المحاكاة. اسأل المنظمين عن خيارات الوصول.']
        : c.mode === 'demo' && c.now >= minuteOn(c.meta.ceremony.date, '00:00') && c.now < minuteOn(c.meta.ceremony.date, '15:00')
          ? ['يمكنك التخطيط الآن. تبدأ حافلات السكن الساعة ٣:٠٠ مساءً في الجدول التجريبي.'] : []
    };
  },
  gate(s, p, c) {
    const event = c.meta.ceremony;
    return {
      summary: 'تجمّع في المبنى المخصص ثم ادخل الاستاد مع مجموعتك من البوابة الشرقية.',
      action: 'توجّه إلى نقطة التجمع. بعد الفحص والانتظار اتبع إشارة المنظمين للدخول مع مجموعتك.',
      where: `${assemblyPlace(p)} أولًا. ثم ${graduateGate(p)} للاستاد الرياضي، المبنى 36.`,
      when: `يوم ${formatDemoDate(event.date)}، تجمّع ${before(ASSEMBLY_DEADLINE)}. انتظر تعليمات الدخول.`,
      bring: 'زي التخرج كاملًا.',
      personal: p ? `تجمّعك ${assemblyPlace(p)}. دخول مجموعتك من ${graduateGate(p)}.` : UNRESOLVED_PROFILE,
      next: `اعرف منطقة جلوسك والصف والمقعد. يبدأ الحفل ${readTime(event.start)}.`,
      steps: [
        'للعائلات البوابة الغربية (1)، وللأفراد البوابة الشمالية (2)، وللضيوف من ذوي الإعاقة البوابة الجنوبية (4).',
        'يبدأ استقبال الضيوف الساعة ٤:٠٠ مساءً حسب الدليل الأساسي. على الضيوف دخول الاستاد قبل ٧:٠٠ مساءً وإبراز الدعوة لمسح رمزها.',
        'كانت مقاعد الضيوف في المدرجات غير مخصصة في الحفل السابق. راجع تنظيم الحفل الفعلي عند الدخول.',
        'تحقّق من لوحات الاستاد؛ أرقام بوابات الحرم الجامعي تخص مسار المركبات.'
      ],
      notice: c.mode === 'demo' && !c.arrived && c.now >= minuteOn(event.date, ASSEMBLY_DEADLINE) && c.now < minuteOn(event.date, event.start)
        ? ['مرّ موعد التجمع في المحاكاة. إذا تأخرت، اسأل المنظمين عند نقطة التجمع عن خطوات الدخول.'] : []
    };
  },
  seating(s, p, c) {
    return {
      action: 'من مدخل الطلاب الشرقي، اتبع ممر منطقتك ثم تحقق من الصف والمقعد مع المنظمين.',
      where: 'مقاعد الخريجين على أرض الاستاد أمام المنصة الغربية. مجموعتا الخريجات في الجهة الشمالية حسب المخطط التاريخي.',
      when: `بعد دخول المجموعة. يبدأ الحفل ${dayAndTime(c.meta.ceremony.date, c.meta.ceremony.start)}.`,
      personal: seatLine(p),
      next: 'انتظر في مقعدك حتى ينادي المنظمون مجموعتك للاصطفاف.',
      steps: ['اتبع بوابة مجموعتك، ثم مدخل الطلاب، ثم قسم كليتك وممر الصف.', 'إذا لم تظهر علامة مطابقة لرقمك، اعرض بطاقة المقعد على المنظم لتحديد الكرسي.'],
      notice: [SEAT_PRECISION]
    };
  },
  certificate(s, p, c) {
    const event = c.meta.ceremony;
    return {
      action: 'انتظر دورك ورافق مجموعتك عبر قوس المسيرة حتى المنصة. بعد فقرة الشهادة اتبع إشارة العودة.',
      where: 'من بداية المسيرة جنوب شرق أرض الملعب إلى القوس الشمالي ثم المنصة غربًا.',
      when: `بداية الحفل ${dayAndTime(event.date, event.start)}. تحرّك عند نداء مجموعتك. النهاية التجريبية ${readTime(event.end)}.`,
      personal: marchLine(p),
      next: 'ابدأ بالاصطفاف ثم اعبر تحت القوس الشمالي.',
      steps: ['ابدأ عند الزاوية الجنوبية الشرقية واتجه شمالًا بمحاذاة الطرف الشرقي.', 'انعطف غربًا واعبر القوس الشمالي، ثم اتجه جنوبًا نحو المنصة الغربية.', 'بعد فقرة الشهادة، اتبع المسار الذي يحدده المنظم للعودة.'],
      notice: ['تصوّر الجولة العودة إلى المقعد. يبين الرسم التاريخي مخرجًا منفصلًا بعد المسيرة؛ اتبع الإشارة الفعلية للمجموعة.']
    };
  },
  after(s, p, c) {
    const event = c.meta.ceremony;
    return {
      action: 'بعد إشارة المنظمين، اتبع المخرج المخصص لمجموعتك ثم التقِ بأهلك في نقطة الالتقاء المتفق عليها.',
      where: `${graduateExit(p)}. وُثقت تجمعات ولقاءات سابقة في الساحات قرب مبنيي 54 و60.`,
      when: `بعد انتهاء الحفل وإشارة السماح بالخروج. يختم الجدول التجريبي الساعة ${readTime(event.end)}.`,
      personal: p ? `${p.name} · ${graduateExit(p)}.` : UNRESOLVED_PROFILE,
      next: 'لا يوجد موعد تالٍ. تحقق من موقف أو حافلة العودة وفق لوحات الخروج.',
      steps: ['اتفق مع أهلك مسبقًا على مكان واضح خارج الاستاد.', 'اتبع اللوحات إلى نقطة النقل أو الموقف. اترك وقتًا لاحتمال الازدحام.'],
      notice: ['مبارك التخرج، وكل التوفيق في خطوتك المقبلة.']
    };
  }
};

/** Resolves the six instruction fields and independent local state for one organizer station. */
export function resolveStation(station, profile, input = {}) {
  const ctx = normalizeContext(input);
  const content = stationContent[station.id](station, profile, ctx);
  const rehearsal = ctx.meta.rehearsal;
  const ceremony = ctx.meta.ceremony;
  const summary = {
    rehearsal: `موعد البروفة التجريبية ${dayAndTime(profile?.rehearsal_date ?? rehearsal.date, rehearsal.start)}. يساعد الحضور في تنظيم المسيرة، وتصف التعليمات أهلية الحصول على دعوة إضافية.`,
    certificate: `يبدأ الحفل التجريبي ${dayAndTime(ceremony.date,ceremony.start)}. تسير كل كلية في دورها نحو المنصة ثم تعود إلى مقاعدها.`
  }[station.id] ?? station.summary;
  return {
    id: station.id, stationId: station.id, order: station.order, title: station.title, phase: station.phase,
    summary, bring: station.bring.join('، ') || EMPTY_BRING,
    steps: station.steps, notice: [], ...content, sources: STATION_SOURCES[station.id],
    profileLabel: profileTitle(profile),
    viewed: ctx.viewed.has(station.id),
    completed: ctx.completed.has(station.id),
    update: ctx.update && station.id === DEMO_UPDATE.stationId ? DEMO_UPDATE : null,
    windowStatus: stationWindowStatus(station, ctx.now)
  };
}

export function stationWindowStatus(station, minute) {
  return minute < station.opens_at ? 'preview' : minute > station.closes_at ? 'closed' : 'open';
}

/** Resolves the five camera beat IDs that make up organizer station ten. */
export function resolveBeats(p, input = {}) {
  const c = normalizeContext(input);
  const common = {
    order: 10, stationId: 'certificate', phase: 'داخل الاستاد وبعده', bring: 'زي التخرج الكامل الذي حضرت به.',
    profileLabel: profileTitle(p), viewed: c.viewed.has('certificate'), completed: c.completed.has('certificate')
  };
  const march = marchLine(p);
  const group = profileGroup(p);
  const flagOrder = {
    male: 'في كل كلية يتقدم البكالوريوس بعلم الكلية، ثم الدراسات العليا بعلمها.',
    female: 'تتقدم حاملة علم واحدة كل مجموعة من مجموعتي الخريجات.'
  }[group];
  const beats = [{
    id: 'lineup', title: 'الاصطفاف', summary: 'اعرف أين يبدأ صف كليتك ومن يسبقها ومن يليها.',
    action: 'ابقَ في مقعدك حتى تُستدعى مجموعتك، ثم اصطفّ مع كليتك ومجموعتك.',
    where: 'نقطة بدء المسيرة عند الركن الجنوبي الشرقي من منطقة جلوس أرض الملعب.',
    when: 'عند إشارة المنظم لمجموعتك. يتغير توقيت الاستدعاء حسب سير الحفل.',
    personal: march, next: 'تحرك شمالًا على الطرف الشرقي نحو قوس المسيرة.',
    steps: [flagOrder, 'اتبع توجيه المنظم إلى نقطة الاصطفاف.'].filter(Boolean),
    notice: ['طريق المقعد إلى نقطة الاصطفاف موضح تخطيطيًا إلى حين اعتماد الممر الفعلي.'],
    sources: ['G-10', 'G-11', 'G-12', 'A3', 'A4', 'A5', 'P']
  }, {
    id: 'north-arch', title: 'قوس المسيرة', summary: 'اعبر القوس وسط الحافة الشمالية لأرض الملعب.',
    action: 'واصل مع مجموعتك شمالًا على الطرف الشرقي، ثم انعطف غربًا واعبر قوس المسيرة.',
    where: 'منتصف الحافة الشمالية لمسار المسيرة.',
    when: 'مع تحرك الصف بعد إشارة الانطلاق.',
    personal: march, next: 'تابع غربًا ثم اتجه جنوبًا بمحاذاة المنصة.',
    steps: ['ابقَ ضمن ترتيب المجموعة أثناء عبور القوس.'], notice: [], sources: ['G-10', 'A5', 'P']
  }, {
    id: 'stage-approach', title: 'الوصول إلى المنصة', summary: 'اقترب من الطرف الغربي وانتظر إشارة الصعود.',
    action: 'اتجه جنوبًا بمحاذاة الطرف الغربي ثم توقّف عند نقطة التوجيه حتى يدعوك المنظم للصعود.',
    where: 'المنصة عند الطرف الغربي لأرض الاستاد.',
    when: 'عند وصول مجموعتك وبإشارة الطاقم.',
    personal: march, next: 'اصعد من المدخل الذي يوجهك إليه الطاقم وواصل إلى موضع تقديم الشهادة.',
    steps: ['اسأل المنظم عن المدخل المناسب واحتياجات الوصول قبل صعود المنصة.'],
    notice: ['يحتاج مدخل الصعود ومستواه ومسار الوصول إلى تأكيد المنظمين.'],
    sources: ['G-08', 'G-10', 'A5', 'P']
  }, {
    id: 'diploma', title: 'لحظة الشهادة', summary: 'مبارك التخرج!',
    action: 'اصعد إلى المنصة بعد الإشارة. تقدّم إلى موضع تقديم الشهادة واتبع تعليمات الطاقم.',
    where: 'على المنصة الغربية في معاينة الجولة.',
    when: 'عند نداء دورك وإشارة الطاقم.',
    personal: p ? `${p.name} · ${p.college} · ${p.degree}.` : UNRESOLVED_PROFILE,
    next: 'بعد فقرة الشهادة، واصل مع المجموعة باتجاه مسار العودة المخصص.',
    steps: ['تابع تعليمات النزول والعودة بعد انتهاء فقرة مجموعتك.'],
    notice: ['مشهد احتفالي داخل المحاكاة. استلام الشهادة يتم عبر إجراءات الحفل الفعلي.'],
    sources: ['T-05', 'G-10', 'G-11', 'P']
  }, {
    id: 'return', title: 'العودة إلى المقعد', summary: 'راجع منطقة جلوسك بعد فقرة المنصة.',
    action: 'غادر المنصة مع مجموعتك واتبع توجيه المنظم إلى منطقة جلوسك، ثم تحقق من صفك ومقعدك.',
    where: 'من المنصة الغربية إلى منطقة الكلية على أرض الاستاد.',
    when: 'بعد فقرة الشهادة وعندما يسمح المنظم بالحركة.',
    personal: seatLine(p), next: 'ابقَ مع مجموعتك حتى إشارة الخروج ثم راجع المخرج المخصص.',
    steps: ['اطلب توجيه الطاقم عند تغير تعليمات العودة أو المغادرة.'],
    notice: [SEAT_PRECISION, 'العودة هنا تخطيطية. في حفل سابق وصفت تعليمات المنظمين خروج المجموعة بعد مسيرتها.'],
    sources: ['T-05', 'G-11', 'H-3', 'S-1', 'P']
  }];
  return beats.map(beat => ({ ...common, ...beat, beat: beat.id }));
}

/**
 * Raw schedule windows are inclusive to the minute. Event phases and personal deadlines
 * determine the suggested next station independently of navigation and prior viewing.
 */
export function recommendStation(stations, profile, input = {}) {
  const ctx = normalizeContext(input);
  const clock = describeClock(ctx);
  const ordered = [...stations].sort((a, b) => a.order - b.order);
  const open = ordered.filter(station => stationWindowStatus(station, ctx.now) === 'open');
  const pending = open.filter(station => !ctx.completed.has(station.id));
  const candidates = pending.length ? pending : open;
  const event = ctx.meta.ceremony;
  const rehearsal = ctx.meta.rehearsal;
  let priority = [];
  if (clock.day === event.date) {
    if (clock.time >= event.end) priority = ['after'];
    else if (clock.time >= event.start) priority = ['certificate', 'seating'];
    else if (clock.time === ASSEMBLY_DEADLINE) priority = ['gate', 'seating'];
    else if (clock.time > ASSEMBLY_DEADLINE) priority = ctx.arrived ? ['seating', 'gate'] : ['gate', 'seating'];
    else if (clock.time >= '15:00') priority = ['gate', ctx.transport === 'shuttle' ? 'buses' : 'parking'];
    else if (clock.time >= '12:00') priority = ctx.transport === 'shuttle' ? ['buses', 'parking'] : ['parking', 'buses'];
    else priority = ['parking', 'seating', 'invitations'];
  } else if (clock.day === rehearsal.date && clock.time >= '18:00' && clock.time <= rehearsal.end) {
    priority = ['rehearsal'];
  } else if (profile?.gown_pickup_date === clock.day) {
    const schedule = ordered.find(station => station.id === 'gown-schedule');
    const hours = schedule ? gownAssignment(schedule, profile).hours : historicalGownHours[profileGroup(profile)];
    const duringPickup = hours && clock.time >= hours[0] && clock.time <= hours[1];
    priority = duringPickup ? ['gown-pickup', 'gown-schedule'] : ['gown-schedule'];
  } else {
    priority = ['graduation-status', 'gown-schedule', 'invitations', 'rehearsal'];
  }
  const phaseExtension = new Set(clock.day === event.date && clock.time > GUEST_DEADLINE && clock.time < event.start && !ctx.arrived ? ['gate'] : []);
  if (clock.day === rehearsal.date && clock.time <= rehearsal.end && clock.time > '22:00') phaseExtension.add('rehearsal');
  const phaseStation = priority.map(id => ordered.find(s => s.id === id)).find(station => station &&
    !ctx.completed.has(station.id) && (pending.includes(station) || phaseExtension.has(station.id)));
  const withDeadline = candidates.filter(station => station.next_deadline?.at >= ctx.now)
    .sort((a, b) => a.next_deadline.at.localeCompare(b.next_deadline.at) || a.order - b.order);
  const available = phaseStation ?? withDeadline[0] ?? candidates[0];
  const next = ordered.filter(station => station.opens_at > ctx.now)
    .sort((a, b) => a.opens_at.localeCompare(b.opens_at) || a.order - b.order)[0];
  const station = available ?? next ?? ordered.at(-1);
  const status = available ? 'available' : next ? 'preview' : 'archive';
  return {
    stationId: station?.id ?? null, order: station?.order ?? null, status, clock,
    label: status === 'available' ? 'المحطة المقترحة' : status === 'preview' ? 'معاينة المحطة القادمة' : 'أرشيف الرحلة',
    openStationIds: open.map(s => s.id), viewed: ctx.viewed.has(station?.id), arrived: ctx.arrived,
    completed: ctx.completed.has(station?.id), update: ctx.update ? DEMO_UPDATE : null
  };
}
