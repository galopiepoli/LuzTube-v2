export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export const DEFAULT_RULES = {
  search: true,
  dailyStarts: 0,
  from: '',
  until: '',
  days: [0, 1, 2, 3, 4, 5, 6],
  maxMinutes: 0,
  blockedTerms: '',
  approvedOnly: false,
  approvedIds: '',
  blockLive: false,
};

const normalize = value => String(value ?? '').normalize('NFKD')
  .replace(/\p{M}/gu, '').toLowerCase();

export function visibleVideo(video, rules, id) {
  const terms = rules.blockedTerms.split(/[\n,]+/).map(term => normalize(term.trim())).filter(Boolean);
  const text = normalize([video?.snippet?.title, video?.snippet?.description].join(' '));
  return (!rules.approvedOnly || rules.approvedIds.split(/\s+/).includes(id))
    && !terms.some(term => text.includes(term));
}

export function scheduleError(rules, now) {
  if (!rules.days.includes(now.getDay())) return 'La reproducción está bloqueada hoy.';
  if (!rules.from || !rules.until || rules.from === rules.until) return '';
  const time = [now.getHours(), now.getMinutes()].map(value => String(value).padStart(2, '0')).join(':');
  const permitted = rules.from < rules.until
    ? time >= rules.from && time < rules.until
    : time >= rules.from || time < rules.until;
  return permitted ? '' : 'La reproducción está fuera del horario permitido.';
}

export function localDay(now) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
}

export function videoError(item, whitelist, rules) {
  if (!item || !item.status?.embeddable) return 'Este video no está disponible para reproducir aquí.';
  if (!whitelist.some(channel => channel.enabled && channel.id === item.snippet?.channelId)) {
    return 'El canal de este video no está habilitado.';
  }
  if (!visibleVideo(item, rules, item.id)) return 'Este video está bloqueado por los controles parentales.';
  if (rules.blockLive && item.snippet.liveBroadcastContent !== 'none') return 'Las transmisiones en vivo y los estrenos pendientes están bloqueados.';
  if (rules.maxMinutes > 0) {
    const duration = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(item.contentDetails?.duration ?? '');
    const seconds = duration?.slice(1).reduce((total, value, i) => total + Number(value || 0) * [86400, 3600, 60, 1][i], 0);
    if (!seconds || seconds > rules.maxMinutes * 60) return 'El video supera la duración permitida o su duración no está disponible.';
  }
  return '';
}
