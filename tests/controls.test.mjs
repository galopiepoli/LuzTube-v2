import { deepEqual, equal, rejects } from 'node:assert/strict';
import { test } from 'node:test';
import { createAdminAuth, LOCKOUT_SECONDS } from '../src/admin.mjs';
import { DEFAULT_RULES, scheduleError, videoError, visibleVideo } from '../src/parental.mjs';
import { isEmbedUrl } from '../desktop/navigation.cjs';

test('admin tiene configuración inicial, guarda solo material derivado y persiste el bloqueo', async () => {
  const map = new Map([['lt_admin_pw', 'legacy']]);
  const storage = {
    get:(key, fallback) => map.get(key) ?? fallback,
    set:(key, value) => map.set(key, value),
    del:key => map.delete(key),
  };
  let now = 1000;
  const auth = createAdminAuth(storage, ()=>now);
  const password = 'Una contraseña "familiar"';
  equal(auth.needsSetup(), true);
  equal(await auth.verify('legacy'), false);
  await rejects(auth.setPassword('123456'));
  await auth.setPassword(password);
  equal(map.has('lt_admin_pw'), false);
  equal(JSON.stringify([...map]).includes(password), false);
  for (let attempt=0; attempt<5; attempt++) equal(await auth.verify('incorrecta'), false);
  const reopened = createAdminAuth(storage, ()=>now);
  equal(await reopened.verify(password), false);
  now += LOCKOUT_SECONDS * 1000;
  equal(await reopened.verify(password), true);
  deepEqual(reopened.status(), {count:0, until:0});
});

test('evalúa días y horarios regulares o que cruzan medianoche', () => {
  const monday = new Date(2026, 11, 7, 23, 0);
  const tuesday = new Date(2026, 11, 8, 1, 0);
  const rules = {...DEFAULT_RULES, from:'22:00', until:'02:00', days:[1]};
  equal(scheduleError(rules, monday), '');
  equal(Boolean(scheduleError(rules, tuesday)), true);
  equal(scheduleError({...rules, days:[1,2]}, tuesday), '');
  equal(Boolean(scheduleError({...rules, from:'09:00', until:'20:00'}, monday)), true);
});

test('la autorización de videos falla ante canales, duración o estado incompatibles', () => {
  const item = {
    id:'M7lc1UVf-VE',
    status:{embeddable:true},
    snippet:{channelId:'UC-approved', title:'Animación', description:'Música', liveBroadcastContent:'none'},
    contentDetails:{duration:'PT5M30S'},
  };
  const whitelist = [{id:'UC-approved', enabled:true}];
  equal(videoError(item, whitelist, DEFAULT_RULES), '');
  equal(Boolean(videoError(item, [], DEFAULT_RULES)), true);
  equal(Boolean(videoError(item, whitelist, {...DEFAULT_RULES,maxMinutes:5})), true);
  equal(Boolean(videoError({...item, contentDetails:{}}, whitelist, {...DEFAULT_RULES,maxMinutes:6})), true);
  equal(Boolean(videoError({...item, snippet:{...item.snippet,liveBroadcastContent:'live'}}, whitelist, {...DEFAULT_RULES,blockLive:true})), true);
  equal(visibleVideo(item, {...DEFAULT_RULES,blockedTerms:'musica'}, item.id), false);
  equal(visibleVideo(item, {...DEFAULT_RULES,approvedOnly:true}, item.id), false);
  equal(visibleVideo(item, {...DEFAULT_RULES,approvedOnly:true,approvedIds:item.id}, item.id), true);
});

test('la app de escritorio admite únicamente la ruta HTTPS de un video embebido', () => {
  equal(isEmbedUrl('https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?controls=0'), true);
  for (const url of [
    'https://www.youtube.com/watch?v=M7lc1UVf-VE',
    'https://www.youtube-nocookie.com/',
    'https://www.youtube-nocookie.com/embed/videoseries',
    'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE/extra',
    'https://www.youtube-nocookie.com.ejemplo.com/embed/M7lc1UVf-VE',
    'https://www.youtube-nocookie.com:444/embed/M7lc1UVf-VE',
    'https://a@www.youtube-nocookie.com/embed/M7lc1UVf-VE',
    'intent://www.youtube-nocookie.com/embed/M7lc1UVf-VE',
  ]) equal(isEmbedUrl(url), false, url);
});
