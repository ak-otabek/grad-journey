function setFact(label, value, name) {
  const group = document.createElement('div');
  group.dataset.fact = name;
  const heading = document.createElement('dt');
  heading.textContent = label;
  const description = document.createElement('dd');
  const room = name === 'place' && value.match(/^(.*غرفة\s+)(\d+(?:-\d+)?)$/u);
  if (room) {
    const code = document.createElement('bdi');
    code.dir = 'ltr';
    code.textContent = room[2];
    description.append(room[1], code);
  } else {
    description.textContent = value;
  }
  group.append(heading, description);
  return group;
}

export function renderStationGuide(facts, next, profile, info) {
  const pickup = info.stationId === 'gown-schedule' || info.stationId === 'gown-pickup';
  const entries = pickup ? [
    ['date', 'يوم الاستلام', info.date],
    ['hours', 'ساعات الاستلام', info.hours],
    ['place', 'المكان', info.where],
    ['bring', 'ما تحضره', info.bring]
  ] : [
    ['place', 'المكان', info.where],
    ['time', 'الوقت', info.when],
    ['bring', 'ما تحضره', info.bring],
    ['assignment', 'تعيينك', info.personal === info.profileLabel ? null : info.personal]
  ];
  facts.dataset.layout = pickup ? 'appointment' : 'station';
  facts.replaceChildren(...entries.filter(([, , value]) => value)
    .map(([name, label, value]) => setFact(label, value, name)));
  next.querySelector('span').textContent = info.next;
  profile.textContent = info.profileLabel;
}
