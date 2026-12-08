import { chairRuns, chairSource } from './assets/stadium-chairs.mjs';

export const floorY = .132;
export const stageY = .46;
const routeY = .156;
const pitchBasis = {
  center: [31.541666666666664, 68.64045847172177],
  east: [11.083333333333329, 4.452938742679343],
  south: [-2.75, 6.40109944260157],
};
const { center, east, south } = pitchBasis;
const eastLength = Math.hypot(...east);
const facing = [-east[0] / eastLength, 0, -east[1] / eastLength];
const floorPoint = (u, v, y) => [
  center[0] + u * east[0] + v * south[0],
  y,
  center[1] + u * east[1] + v * south[1],
];

// These are three editorial registrations in the illustrated campus frame.
// They preserve useful relative positions across differently drawn sources.
export function a5ToWorld([x, y], worldY = floorY) {
  return floorPoint((x - 827) / 566, (y - 447) / 386, worldY);
}

export function v5ToWorld([x, y], worldY = floorY) {
  return a5ToWorld([527 + (x - 1044) * 630 / 1651, 227 + (y - 614) * 432 / 1228], worldY);
}

export function gateMapToWorld([x, y], worldY = floorY) {
  return floorPoint((x - 868.5) / 277, (y - 666.5) / 165, worldY);
}

const a5Source = 'A5 · مسار المسيرة.jpg · G ص. ٩';
const gateSource = 'A1 · خريطة بوابات الاستاد.png · G ص. ١٧–١٨';
const v5Source = 'S · مخطط الجلوس (V5)، ص. ١';
const stageOutlinePx = [
  [735, 1117], [836, 954], [942, 987], [1014, 1087], [980, 1163],
  [980, 1293], [1014, 1367], [942, 1470], [836, 1501], [735, 1335],
];

function anchor(id, label, sourcePx, project, source, detail, height = routeY) {
  return { id, label, sourcePx, point: project(sourcePx, height), source, detail };
}

const anchors = {
  east3: anchor('east3', 'البوابة الشرقية ٣', [1012, 870], gateMapToWorld, gateSource, 'الدخول للخريجين والخريجات بعد التجمّع وفق توزيع الدليل التجريبي.'),
  west1: anchor('west1', 'البوابة الغربية ١', [726, 491], gateMapToWorld, gateSource, 'للضيوف العائلات وفق توزيع الدليل التجريبي.'),
  north2: anchor('north2', 'البوابة الشمالية ٢', [1036, 474], gateMapToWorld, gateSource, 'للضيوف الأفراد وفق توزيع الدليل التجريبي.'),
  south4: anchor('south4', 'البوابة الجنوبية ٤', [716, 860], gateMapToWorld, gateSource, 'للضيوف من ذوي الإعاقة، مقابل موقف ٦٠ في المخطط. تفاصيل المسار المهيأ وميوله قيد التحقق.'),
  B54: anchor('B54', 'تجمّع الخريجين · مبنى ٥٤', [1356, 1088], gateMapToWorld, gateSource, 'التجمّع قبل الخامسة مساءً في السيناريو التجريبي.'),
  B60: anchor('B60', 'تجمّع الخريجات · مبنى ٦٠', [1101, 1024], gateMapToWorld, gateSource, 'التجمّع قبل الخامسة مساءً في السيناريو التجريبي.'),
  maleExit: anchor('maleExit', 'مخرج الخريجين', [593, 767], gateMapToWorld, gateSource, 'مخرج ما بعد الحفل في الجهة الغربية وفق الخريطة التخطيطية.'),
  femaleExit: anchor('femaleExit', 'مخرج الخريجات', [1112, 747], gateMapToWorld, gateSource, 'مخرج ما بعد الحفل في الجهة الشرقية وفق الخريطة التخطيطية.'),
  outerEntrance: anchor('outerEntrance', 'المدخل الخارجي في مخطط الجلوس', [3307, 1828], v5ToWorld, v5Source, 'عتبة القطر الجنوبي الشرقي في المخطط التاريخي.'),
  outerEntryArrow: anchor('outerEntryArrow', 'اتجاه المدخل نحو أرضية الاستاد', [2683, 1447], v5ToWorld, v5Source, 'رأس السهم الداخلي لمسار الدخول التاريخي.'),
  interiorEntrance: anchor('interiorEntrance', 'مدخل الطلاب على أرضية الاستاد', [2665, 1227], v5ToWorld, v5Source, 'نقطة دخول داخلية كما تظهر في مخطط الجلوس التاريخي.'),
  lineup: anchor('lineup', 'بداية الاصطفاف جنوب شرق الاستاد', [1157, 547], a5ToWorld, a5Source, 'موقع البداية بحسب الرسم التاريخي. نقطة تجمع كل كلية على الأرض قيد التحقق.'),
  northArch: anchor('northArch', 'بوابة المسيرة شمالاً', [868, 227], a5ToWorld, a5Source, 'يمر الموكب غرباً من هنا على الحافة الشمالية.'),
  stageApproach: anchor('stageApproach', 'المرور أمام المنصة غرباً', [527, 446], a5ToWorld, a5Source, 'الممر الذي يمر أمام المنصة. طريقة الصعود يؤكدها المنظّمون.'),
  stage: anchor('stage', 'منصة استقبال الشهادة', [875, 1228], v5ToWorld, v5Source, 'موضع المنصة من المخطط التاريخي. الارتفاع في الجولة توضيحي.', stageY),
  historicalExit: anchor('historicalExit', 'نهاية المسيرة في مخططها التاريخي', [1483, 657], a5ToWorld, a5Source, 'نهاية المسار في مرفق المسيرة. مخرجا المغادرة المخصصان يظهران باسمين مستقلين في مخطط البوابات.'),
};

const collegeNames = {
  CPG: 'البترول وعلوم الأرض',
  CCH: 'الكيميائيات والمواد',
  CDB: 'التصاميم والبيئة المبنية',
  KBS: 'كلية الأعمال',
  CCM: 'الحوسبة والرياضيات',
  CEP: 'الهندسة والفيزياء',
};
const groupNames = { M: 'الخريجون', FB: 'خريجات البكالوريوس', FG: 'خريجات الدراسات العليا' };
const menMajorOrder = ['CPG', 'CCH', 'CDB', 'KBS', 'CCM', 'CEP'];
const womenMajorOrder = {
  FB: ['CCM', 'CEP', 'CCH', 'KBS', 'CPG', 'CDB'],
  FG: ['CCM', 'CCH', 'CDB', 'KBS', 'CEP', 'CPG'],
};
const marchOrder = { M: [...menMajorOrder].reverse(), ...womenMajorOrder };
const menXs = [1472, 1861, 2079, 2495];
const womenXs = [1472, 1728, 1900, 2072, 2211, 2314, 2569];
const menYs = [1058, 1111, 1164, 1218, 1271, 1324, 1377, 1431, 1480, 1534, 1587, 1637, 1694];
const womenYs = [764, 820, 870, 919, 983];
const sections = [];
const sectionById = new Map();
const aliases = {};

for (const [group, order] of Object.entries({ M: menMajorOrder, ...womenMajorOrder })) {
  for (const college of order) {
    const id = `${college}-${group}`;
    const section = {
      id, college, collegeName: collegeNames[college], group,
      label: `${collegeNames[college]} · ${groupNames[group]}`,
      source: v5Source, authority: 'historical-diagram',
      historicalAllocation: chairSource.allocationBySection[id],
      drawnCount: 0, rowIds: [], seatIds: [], aisleIds: [], boundsPx: [Infinity, Infinity, -Infinity, -Infinity],
    };
    const profileCodes = group === 'M' ? [`${college}-MB`, `${college}-MG`] : [id];
    for (const code of profileCodes) aliases[code] = id;
    section.profileZoneAliases = profileCodes;
    sections.push(section);
    sectionById.set(id, section);
  }
}

const graphicRows = [];
const rowById = new Map();
const seats = [];
const seatById = new Map();
const bankById = new Map();
const pad = number => String(number).padStart(2, '0');
const laneGroup = group => group === 'M' ? 'M' : 'F';

for (const [sourceBankId, boundingYs, rows] of chairRuns) {
  const [, sectionId, bankNo, runNo = '1'] = sourceBankId.match(/^(.+)-bank-(\d+)(?:-run-(\d+))?$/);
  const section = sectionById.get(sectionId);
  const bank = { id: sourceBankId, sectionId, boundingYs, rowIds: [], seatIds: [] };
  const run = section.group === 'M' ? ['W', 'C', 'E'][Number(runNo) - 1] : '';
  const runIndex = run ? Number(runNo) - 1 : womenMajorOrder[section.group].indexOf(section.college);
  const runXs = run ? menXs : womenXs;
  rows.forEach((chairMarks, rowIndex) => {
    const row = rowIndex + 1;
    const rowId = `B${pad(bankNo)}${run}-R${pad(row)}`;
    const id = `${sectionId}-${rowId}`;
    const rowX = chairMarks.reduce((sum, mark) => sum + mark[0], 0) / chairMarks.length;
    const rail = {
      id, rowId, row, sourceBankId, sectionId, label: `الصف التدريبي ${rowId}`,
      runIndex, point: v5ToWorld([rowX, (chairMarks[0][1] + chairMarks.at(-1)[1]) / 2]),
      rowEnds: [], seatIds: [],
    };
    for (const [end, aisleY] of [['north', boundingYs[0]], ['south', boundingYs[1]]]) {
      if (section.group === 'M' && aisleY === 983) continue;
      const sourcePx = [rowX, aisleY];
      rail.rowEnds.push({ end, aisleId: laneId(section.group, aisleY, runIndex), sourcePx, point: v5ToWorld(sourcePx, routeY) });
    }
    rail.runXs = [runXs[runIndex], runXs[runIndex + 1]];
    graphicRows.push(rail);
    rowById.set(id, rail);
    bank.rowIds.push(id);
    section.rowIds.push(id);

    chairMarks.forEach((sourcePx, seatIndex) => {
      const seat = seatIndex + 1;
      const seatId = `P-${id}-S${pad(seat)}`;
      const point = v5ToWorld(sourcePx);
      const chair = {
        id: seatId, sectionId, sourceBankId, rowId, row, seat, point,
        position: point, facing, sourcePx, authority: 'practice-only',
        label: `مقعد تدريبي ${pad(seat)} · ${rowId} · ${sectionId}`,
      };
      const [x, y] = sourcePx;
      const [minX, minY, maxX, maxY] = section.boundsPx;
      section.boundsPx = [Math.min(minX, x), Math.min(minY, y), Math.max(maxX, x), Math.max(maxY, y)];
      section.drawnCount++;
      seats.push(chair);
      seatById.set(seatId, chair);
      rail.seatIds.push(seatId);
      bank.seatIds.push(seatId);
      section.seatIds.push(seatId);
    });
  });
  bankById.set(sourceBankId, bank);
}

for (const section of sections) {
  const [west, north, east, south] = section.boundsPx;
  section.point = v5ToWorld([(west + east) / 2, (north + south) / 2], .27);
  section.allocationDifference = section.drawnCount - section.historicalAllocation;
}

const aisles = [];
const aisleById = new Map();
const graph = new Map();
const nodeId = ([x, y]) => `${x},${y}`;

function laneId(group, y, runIndex) {
  return `V5-${laneGroup(group)}-L${y}-${runIndex + 1}`;
}

function addAisle(id, label, sourcePoints, { direction = null, rowEnds = [], kind, audience }) {
  const rowIds = [...new Set(rowEnds.map(end => end.rowId))];
  const sectionIds = [...new Set(rowIds.map(rowId => rowById.get(rowId).sectionId))];
  const rowLabels = sectionIds.map(sectionId => {
    const ids = rowIds.filter(rowId => rowById.get(rowId).sectionId === sectionId);
    return `${sectionId} · ${ids.length} صف`;
  });
  const points = sourcePoints.map(sourcePx => v5ToWorld(sourcePx, routeY));
  const broadCoverage = kind === 'historical-entry' ? 'مدخل باتجاه نطاقات الخريجين والخريجات'
    : kind === 'historical-egress' ? `اتجاه عام لخروج ${groupNames[audience] ?? 'الخريجات'}`
      : 'لا يجاور صفاً مرسوماً عند هذا الامتداد';
  const aisle = {
    id, label, coverageLabel: rowLabels.join(' / ') || broadCoverage, kind, audience,
    sourcePoints, points, source: v5Source, direction,
    status: 'documented', authority: 'historical-diagram', eventAuthorization: false,
    coverage: { sectionIds, rowIds, rowEnds, seatIds: rowIds.flatMap(rowId => rowById.get(rowId).seatIds) },
  };
  aisleById.set(id, aisle);
  aisles.push(aisle);
  for (const sectionId of sectionIds) sectionById.get(sectionId).aisleIds.push(id);

  for (let index = 1; index < sourcePoints.length; index++) {
    const a = sourcePoints[index - 1];
    const b = sourcePoints[index];
    const distance = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const [from, to] of [[a, b], [b, a]]) {
      const key = nodeId(from);
      if (!graph.has(key)) graph.set(key, []);
      graph.get(key).push({ to, distance, aisle });
    }
  }
  return aisle;
}

const laneRowEnds = new Map();
for (const row of graphicRows) {
  for (const end of row.rowEnds) {
    if (!laneRowEnds.has(end.aisleId)) laneRowEnds.set(end.aisleId, []);
    laneRowEnds.get(end.aisleId).push({ rowId: row.id, ...end });
  }
}
function laneRowCoverage(first, last, laneYs, group, indices) {
  return laneYs.slice(first, last + 1).flatMap(y =>
    indices.flatMap(index => laneRowEnds.get(laneId(group, y, index)) ?? []));
}

function horizontalLanes(group, xs, ys) {
  for (const [laneIndex, y] of ys.entries()) {
    for (let index = 0; index < xs.length - 1; index++) {
      const id = laneId(group, y, index);
      const visualDirection = group === 'F'
        ? ([820, 870, 919].includes(y) ? 'east' : null)
        : (y === 1694 || index > 0 ? 'west' : 'east');
      const sectors = group === 'M' ? ['الغربي', 'الأوسط', 'الشرقي'] : ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'];
      addAisle(id, `ممر ${group === 'M' ? 'الخريجين' : 'الخريجات'} ${pad(laneIndex + 1)} · الجزء ${sectors[index]}`,
        [[xs[index], y], [xs[index + 1], y]], {
          direction: visualDirection, rowEnds: laneRowEnds.get(id) ?? [], kind: 'lane', audience: group,
        });
    }
  }
}
horizontalLanes('M', menXs, menYs);
horizontalLanes('F', womenXs, womenYs);

const menSpineLabels = ['الممر الفاصل الأول للخريجين', 'الممر الفاصل الثاني للخريجين', 'الممر الجامع الشرقي للخريجين'];
for (let index = 1; index < menXs.length; index++) {
  const nearRuns = index === 3 ? [2] : [index - 1, index];
  for (let lane = 1; lane < menYs.length; lane++) {
    addAisle(`V5-M-X${index}-${lane}`, menSpineLabels[index - 1],
      [[menXs[index], menYs[lane - 1]], [menXs[index], menYs[lane]]], {
        direction: index === 1 ? 'south' : null,
        rowEnds: laneRowCoverage(lane - 1, lane, menYs, 'M', nearRuns), kind: 'spine', audience: 'M',
      });
  }
}

for (let seam = 1; seam < womenXs.length - 1; seam++) {
  for (let lane = 1; lane < womenYs.length; lane++) {
    addAisle(`V5-F-X${seam}-${lane}`, 'الفاصل بين أقسام الخريجات',
      [[womenXs[seam], womenYs[lane - 1]], [womenXs[seam], womenYs[lane]]], {
        rowEnds: laneRowCoverage(lane - 1, lane, womenYs, 'F', [seam - 1, seam]), kind: 'seam', audience: 'F',
      });
  }
}

addAisle('V5-F-EAST', 'الممر الجامع الشرقي للخريجات',
  [...womenYs.map(y => [2569, y]), [2569, 1227], [2569, 1332], [2666, 1332]],
  { direction: 'south-then-east', rowEnds: laneRowCoverage(0, womenYs.length - 1, womenYs, 'F', [0, 1, 2, 3, 4, 5]), kind: 'collector', audience: 'F' });
addAisle('V5-M-SOUTH', 'الممر الجنوبي إلى محيط الملعب',
  [[1472, 1694], [1472, 1812]],
  { direction: 'south', rowEnds: laneRowCoverage(menYs.length - 1, menYs.length - 1, menYs, 'M', [0, 1, 2]), kind: 'collector', audience: 'M' });

const arrivalCues = [addAisle('V5-ARROW-IN', 'اتجاه المدخل الخارجي نحو الملعب',
  [anchors.outerEntrance.sourcePx, anchors.outerEntryArrow.sourcePx],
  { direction: 'northwest', kind: 'historical-entry', audience: 'graduates' })];
const departureCues = {
  male: addAisle('V5-EXIT-M', 'إشارة خروج الخريجين في المخطط التاريخي',
    [[1073, 1623], [780, 1623]], { direction: 'west', kind: 'historical-egress', audience: 'M' }),
  female: addAisle('V5-EXIT-F', 'إشارة خروج الخريجات في المخطط التاريخي',
    [[2667, 1616], [2954, 1616]], { direction: 'east', kind: 'historical-egress', audience: 'F' }),
};

const practiceNote = 'أرقام الصفوف والمقاعد التدريبية ترقيم تعريفي لرسم تاريخي. اتبع التخصيص وتعليمات المنظّمين في يوم الحفل.';
const previewNote = 'مسار تدريبي بين معالم المخطط. استعن بالمنظّمين للتحقق من المداخل وتوجيهات الحركة يوم الحفل.';
const unresolved = {
  fixtureChairCrosswalk: 'الربط بين التخصيص التجريبي ورقم المقعد على خريطة ميدانية غير متاح.',
  permanentStandSeats: 'أرقام المدرجات الدائمة وعدد مقاعدها ومساراتها المهيأة قيد التحقق.',
  officialNamingAndResets: 'أسماء الممرات الرسمية وترقيم الصفوف والمقاعد واتجاهه ونقاط إعادة الترقيم قيد التحقق.',
  maleLevelBoundary: 'يظهر تخصيص البكالوريوس أو الدراسات العليا كنص، ويشير الرسم إلى نطاق الكلية المشترك للخريجين.',
  accessibility: 'المنحدرات، الدرج، وملاءمة المسار للكراسي المتحركة قيد التحقق.',
  floorLink: 'الربط بين البوابة وممرات أرضية الاستاد، وموقع كل مجموعة في الاصطفاف، يوضحه فريق التنظيم.',
  stageReturn: 'صعود المنصة والعودة إلى الجلوس بعد الشهادة موضحان كتدريب حسب طلب الجولة. اتبع توجيه المنظّمين أثناء الحفل.',
};

function normalize(value) {
  return String(value ?? '').normalize('NFKC').toUpperCase()
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/[‐‑‒–—−]/g, '-').trim();
}

function resolveSection(zone) {
  const id = normalize(zone);
  return sectionById.get(aliases[id] ?? id) ?? null;
}

/** Resolves a simulated assignment to its historical zone. Fixture row/seat
 * values stay text in the result and have no association to a practice chair. */
export function seatForProfile(profile) {
  const fixtureZone = profile?.seat_zone ?? profile?.seatZone ?? profile?.zone;
  const section = resolveSection(fixtureZone);
  if (!section) return null;
  const valueAsText = value => value == null ? '' : String(value);
  const row = valueAsText(profile.seat_row ?? profile.seatRow ?? profile.row);
  const seat = valueAsText(profile.seat_number ?? profile.seatNumber ?? profile.seat);
  const assignmentParts = [normalize(fixtureZone)];
  if (row) assignmentParts.push(`صف ${row}`);
  if (seat) assignmentParts.push(`مقعد ${seat}`);
  const group = normalize(fixtureZone).split('-').at(-1);
  const male = section.group === 'M';
  return {
    sectionId: section.id, section, point: section.point, fixtureZone: normalize(fixtureZone),
    row, seat, label: assignmentParts.join(' · '), authority: 'fixture-only',
    precision: 'section', note: unresolved.fixtureChairCrosswalk,
    assembly: male ? anchors.B54 : anchors.B60,
    entrance: anchors.east3, exit: male ? anchors.maleExit : anchors.femaleExit,
    lineup: {
      group, label: profile.march_group ?? profile.marchGroup ?? groupNames[section.group],
      order: profile.college_order_in_march ?? profile.collegeOrderInMarch ?? marchOrder[section.group].indexOf(section.college) + 1,
      point: anchors.lineup.point, locationPrecision: 'common-historical-start',
    },
  };
}

const seatSearchText = new Map(seats.map(seat => {
  const { collegeName, group, profileZoneAliases } = sectionById.get(seat.sectionId);
  return [seat.id, normalize(`${seat.id} ${seat.label} ${collegeName} ${groupNames[group]} ${profileZoneAliases.join(' ')}`)];
}));

/** Practice chairs only. Queries may be exact IDs, section labels/aliases,
 * row codes or search terms. Paging keeps the default result list concise. */
export function searchSeats(query = '', { sectionId, section, rowId, seat, limit = 30, offset = 0 } = {}) {
  const text = normalize(query);
  const sectionFilter = sectionId ?? section;
  const zone = sectionFilter ? resolveSection(sectionFilter) : null;
  if (sectionFilter && !zone) return [];
  const direct = seatById.get(text);
  const candidateSet = direct ? [direct] : (zone ? zone.seatIds.map(id => seatById.get(id)) : seats);
  const rowCode = normalize(rowId);
  const seatNumber = normalize(seat);
  const terms = text.split(/[\s·,،]+/).filter(Boolean);
  const matches = candidateSet.filter(chair =>
    (!zone || chair.sectionId === zone.id) &&
    (!rowCode || chair.rowId === rowCode || `${chair.sectionId}-${chair.rowId}` === rowCode) &&
    (!seatNumber || pad(chair.seat) === seatNumber.padStart(2, '0')) &&
    (direct || terms.every(term => seatSearchText.get(chair.id).includes(term))));
  const start = Math.max(0, Number.isInteger(offset) ? offset : 0);
  const end = limit === Infinity ? undefined : start + Math.max(0, Number.isFinite(limit) ? Math.trunc(limit) : 30);
  return matches.slice(start, end);
}

const previewRoots = { M: [2495, 1218], F: [2569, 1227] };
const worldV5 = pixels => pixels.map(pixel => v5ToWorld(pixel, routeY));
const worldA5 = pixels => pixels.map(pixel => a5ToWorld(pixel, routeY));
const walk = (id, kind, label, points, { source = '', status = 'illustrative', ...context } = {}) => ({
  id, kind, label, points, source, status, eventAuthorization: false, ...context,
});

function traversalsFrom(group, root) {
  const paths = new Map([[nodeId(root), { point: root, length: 0 }]]);
  const pending = new Map([[nodeId(root), paths.get(nodeId(root))]]);
  while (pending.size) {
    const [key, path] = [...pending].sort((left, right) => left[1].length - right[1].length)[0];
    pending.delete(key);
    for (const { to, distance, aisle } of graph.get(key) ?? []) {
      if (aisle.audience !== group) continue;
      const nextKey = nodeId(to);
      const length = path.length + distance;
      if (length >= (paths.get(nextKey)?.length ?? Infinity)) continue;
      const next = { point: to, length, aisle, from: path };
      paths.set(nextKey, next);
      pending.set(nextKey, next);
    }
  }
  return paths;
}

const entryTrees = Object.fromEntries(Object.entries(previewRoots)
  .map(([group, root]) => [group, traversalsFrom(group, root)]));

function closestRowEnd(row, preferredY, tree) {
  const candidates = row.rowEnds.flatMap(end => row.runXs.map(x => {
    const path = tree.get(nodeId([x, end.sourcePx[1]]));
    return {
      end, path,
      cost: (path?.length ?? Infinity) + Math.abs(end.sourcePx[0] - x) + Math.abs(end.sourcePx[1] - preferredY),
    };
  }));
  return candidates.reduce((best, candidate) => candidate.cost < best.cost ? candidate : best);
}

function accessFor(section, chair) {
  const group = laneGroup(section.group);
  const entryTree = entryTrees[group];
  const [west, north, east, south] = section.boundsPx;
  const focus = [(west + east) / 2, (north + south) / 2];
  const distanceToFocus = rowId => {
    const { rowEnds } = rowById.get(rowId);
    return Math.hypot(rowEnds[0].sourcePx[0] - focus[0], rowEnds[0].sourcePx[1] - focus[1]);
  };
  const rowKey = chair ? `${chair.sectionId}-${chair.rowId}` : section.rowIds.reduce((best, rowId) =>
    distanceToFocus(rowId) < distanceToFocus(best) ? rowId : best);
  const row = rowById.get(rowKey);
  const preferredY = chair?.sourcePx[1] ?? focus[1];
  const { end, path } = closestRowEnd(row, preferredY, entryTree);
  const paths = [];
  for (let step = path; step?.from; step = step.from) paths.unshift(step);
  const root = previewRoots[group];
  const connectorCoords = group === 'M' ? [[2495, 1227], root] : [root];
  const corridor = [
    walk('zone-connector', 'section', `إلى نطاق ${section.label}`,
      [anchors.interiorEntrance.point, ...worldV5(connectorCoords)],
      { source: `${gateSource} / ${v5Source}`, sectionId: section.id }),
    ...paths.map(({ from, point, aisle }) => walk(`toward-${aisle.id}-${nodeId(point)}`, 'aisle', aisle.label,
      worldV5([from.point, point]), {
        source: v5Source, aisleId: aisle.id, historicalDirection: aisle.direction,
      })),
  ];
  const aisle = aisleById.get(end.aisleId);
  const localizedAisle = walk(`near-${row.id}`, 'aisle',
    chair ? aisle.label : `معاينة نطاق ${section.label}`,
    [v5ToWorld(path.point, routeY), end.point],
    { source: v5Source, aisleId: aisle.id, sectionId: section.id, historicalDirection: aisle.direction });
  const branch = chair ? [
    walk(`row-${row.id}`, 'row', row.label,
      [end.point, v5ToWorld(chair.sourcePx, routeY)],
      { source: v5Source, rowId: row.id, sectionId: section.id, aisleId: end.aisleId, practiceOnly: true }),
  ] : [];
  return { segments: [...corridor, localizedAisle, ...branch], row, end, terminal: branch.at(-1)?.points.at(-1) ?? end.point };
}

const entry = [
  walk('gate-to-outer-threshold', 'entrance', 'البوابة الشرقية إلى العتبة الخارجية',
    [anchors.east3.point, anchors.outerEntrance.point], { source: `${gateSource} / ${v5Source}` }),
  walk('v5-entry-arrow', 'entrance', 'اتجاه الدخول في مخطط الجلوس التاريخي',
    [anchors.outerEntrance.point, anchors.outerEntryArrow.point],
    { source: v5Source, status: 'documented', historicalDirection: 'northwest' }),
  walk('outer-to-field-door', 'entrance', 'متابعة توضيحية نحو مدخل أرضية الاستاد',
    [anchors.outerEntryArrow.point, anchors.interiorEntrance.point], { source: v5Source }),
];

const procession = [
  walk('start-to-arch', 'procession', 'من نقطة الاصطفاف شمالاً ثم غرباً إلى بوابة المسيرة',
    worldA5([[1157, 547], [1157, 272], [1154, 250], [1142, 235], [1123, 227], [868, 227]]),
    { status: 'documented', source: a5Source }),
  walk('arch-to-stage-approach', 'procession', 'من بوابة المسيرة غرباً ثم جنوباً أمام المنصة',
    worldA5([[868, 227], [527, 227], [527, 446]]), { status: 'documented', source: a5Source }),
  walk('stage-deck', 'stage', 'انتقال توضيحي من ممر المسيرة إلى نقطة الشهادة',
    [anchors.stageApproach.point, anchors.stage.point], { source: `${a5Source} / ${v5Source}` }),
];
const historicalFinish = [
  walk('historical-south-leg', 'historical-departure', 'جنوباً أمام المنصة ثم شرقاً بمحاذاة الملعب',
    worldA5([[527, 446], [527, 659], [1068, 659]]), { status: 'documented', source: a5Source }),
  walk('historical-finish', 'historical-departure', 'إلى بوابة نهاية المسيرة في الرسم التاريخي',
    worldA5([[1068, 659], [1167, 631], [1249, 604], [1312, 597], [1380, 613], [1483, 657]]),
    { status: 'documented', source: `${a5Source} / H ص. ٣` }),
];

const sightlineToLineup = [anchors.interiorEntrance.point, anchors.lineup.point];
function reversePreview(segments, purpose, suffix) {
  return [...segments].reverse().map(segment => walk(`${suffix}-${segment.id}`, purpose, segment.label,
    [...segment.points].reverse(), { source: segment.source, aisleId: segment.aisleId, historicalDirection: segment.historicalDirection }));
}

function stationDeparture(section, access) {
  const male = section.group === 'M';
  const cue = male ? departureCues.male : departureCues.female;
  const exit = male ? anchors.maleExit : anchors.femaleExit;
  const bypass = male
    ? [[2495, 1694], [1472, 1694], [1472, 1812], [1270, 1812], [1149, 1778], [1090, 1705], [1073, 1623]]
    : [[2569, 1332], [2666, 1332], [2667, 1616]];
  return [
    ...reversePreview(access.segments.slice(1), 'departure', 'departure'),
    walk('toward-egress-cue', 'departure', 'معاينة توضيحية من الممرات إلى إشارة الخروج التاريخية',
      [...worldV5([previewRoots[laneGroup(section.group)], ...bypass])], { source: v5Source }),
    walk(cue.id, 'departure', cue.label, cue.points, { source: cue.source, status: cue.status, historicalDirection: cue.direction }),
    walk('toward-assigned-exit', 'departure', exit.label, [cue.points.at(-1), exit.point],
      { source: gateSource, destination: male ? 'نحو مواقف مبنى ٦٠' : 'نحو مواقف قرب مبنى ٥٤' }),
  ];
}

/** Accepts a practice ID / seat record, a section code, or a fixture profile.
 * Choose a specific practice chair separately with practiceSeatId.
 * Each phase starts at the previous phase's diagram-relative endpoint. */
export function getSeatRoute(target, { practiceSeatId } = {}) {
  const targetId = typeof target === 'string' ? normalize(target) : target?.id;
  const practiceId = practiceSeatId ? normalize(practiceSeatId) : targetId;
  const chair = seatById.get(practiceId) ?? null;
  const assignment = typeof target === 'object' && target ? seatForProfile(target) : null;
  const section = seatForSection(chair?.sectionId ?? assignment?.sectionId ?? targetId ?? target?.sectionId);
  if (!section) return null;
  const access = accessFor(section, chair);
  const seatTarget = chair ? walk('practice-chair', 'seat', chair.label,
    [access.terminal, chair.point], { source: v5Source, practiceOnly: true, seatId: chair.id }) : null;
  const seatApproach = [...access.segments, ...(seatTarget ? [seatTarget] : [])];
  const toSeat = [...entry, ...seatApproach];
  const toLineup = [
    ...reversePreview(seatApproach, 'lineup', 'lineup'),
    walk('entry-to-lineup', 'lineup', anchors.lineup.label, sightlineToLineup,
      { source: `${v5Source} / ${a5Source}` }),
  ];
  const returnToSeat = [
    walk('stage-return-perimeter', 'return', unresolved.stageReturn,
      [anchors.stage.point, ...worldA5([[527, 446], [527, 659], [1157, 659], [1157, 547]])],
      { source: `${a5Source} / T ص. ٥` }),
    walk('lineup-to-seating-entry', 'return', 'من محيط الاستاد إلى نطاق الجلوس',
      [...sightlineToLineup].reverse(), { source: `${a5Source} / ${v5Source}` }),
    ...seatApproach.map(segment => ({ ...segment, id: `return-${segment.id}`, kind: 'return' })),
  ];
  const departure = stationDeparture(section, { ...access, segments: seatApproach });
  return {
    section, sectionId: section.id, assignment, seat: chair, row: chair ? access.row : null,
    precision: chair ? 'practice-chair' : 'section', point: chair?.point ?? access.terminal,
    note: chair ? practiceNote : unresolved.fixtureChairCrosswalk, previewNote,
    entry: toSeat, seating: toSeat, lineup: toLineup, procession,
    return: returnToSeat, departure, historicalFinish,
    exit: section.group === 'M' ? anchors.maleExit : anchors.femaleExit,
    segments: [...toSeat, ...toLineup, ...procession, ...returnToSeat, ...departure],
  };
}

export function seatForSection(sectionId) {
  return resolveSection(sectionId);
}

/** Selected IDs and a small nearest group of labels are the only close-range
 * labels. A wide view uses college/group sections instead of seat labels. */
export function stadiumLabels({ level = 'section', focus, sectionId, selectedSeat, max = 10 } = {}) {
  const zone = resolveSection(sectionId);
  const selected = seatById.get(normalize(selectedSeat));
  const relevant = level === 'seat' ? (zone ? zone.seatIds.map(id => seatById.get(id)) : seats)
    : level === 'row' ? (zone ? zone.rowIds.map(id => rowById.get(id)) : graphicRows)
      : level === 'aisle' ? (zone ? zone.aisleIds.map(id => aisleById.get(id)) : aisles)
        : sections;
  const labelPoint = entry => entry.point ?? entry.points[Math.floor(entry.points.length / 2)];
  const focusDistance = entry => {
    const point = labelPoint(entry);
    return Math.hypot(point[0] - focus[0], point[2] - focus.at(-1));
  };
  const items = focus ? [...relevant].sort((a, b) => focusDistance(a) - focusDistance(b)) : relevant;
  const limited = Math.max(0, Math.min(30, max));
  const selectedOutside = limited > 0 && selected && !items.slice(0, limited).includes(selected);
  const visible = selectedOutside ? [selected, ...items.slice(0, limited - 1)] : items.slice(0, limited);
  return visible.map(entry => ({
    id: entry.id, label: entry.label, point: labelPoint(entry), selected: entry === selected,
    coverageLabel: entry.coverageLabel,
  }));
}

export const stadium = {
  pitchBasis, floorY, stageY, anchors, sections, aliases, seats, rows: graphicRows, aisles,
  banks: [...bankById.values()], marchOrder,
  practiceNote, previewNote, unresolved, chairSource, procession, arrivalCues, departureCues, historicalFinish,
  stageOutline: stageOutlinePx.map(point => v5ToWorld(point, stageY)),
  registration: {
    practiceNumbering: 'صفوف محلية داخل كل كتلة، من الغرب إلى الشرق. يبدأ عدّ المقاعد شمال كل صف. تعرض هذه الأرقام الرسم التاريخي للتدريب.',
    sourceSizes: { v5: [3477, 2456], a5: [1600, 893], gateMap: [1600, 1338] },
    a5PitchCorners: [[544, 254], [1110, 254], [1110, 640], [544, 640]],
    v5FloorExtent: [1044, 614, 2695, 1842], a5RouteExtent: [527, 227, 1157, 659],
    sourceEvidence: { v5: v5Source, a5: a5Source, gateMap: gateSource, rehearsalReturn: 'T ص. ٥', historicalDeparture: 'H ص. ٣' },
    precision: 'illustrated-registration',
  },
};
