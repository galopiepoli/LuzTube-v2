const { app, BrowserWindow, Menu, net, session } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { APP_URL, isEmbedUrl } = require('./navigation.cjs');

const resources = new Map([
  [APP_URL, ['index.html', 'text/html; charset=utf-8']],
  [new URL('app.js', APP_URL).href, ['app.js', 'text/javascript; charset=utf-8']],
]);

function createWindow() {
  const window = new BrowserWindow({
    width:1200, height:820, minWidth:360, minHeight:480,
    webPreferences:{
      sandbox:true,
      contextIsolation:true,
      nodeIntegration:false,
      devTools:false,
      webviewTag:false,
    },
  });
  const content = window.webContents;
  content.setWindowOpenHandler(()=>({action:'deny'}));
  content.on('will-frame-navigate', event=>{
    if (event.isMainFrame ? event.url !== APP_URL : !isEmbedUrl(event.url)) event.preventDefault();
  });
  content.on('will-redirect', event=>{
    if (event.isMainFrame ? event.url !== APP_URL : !isEmbedUrl(event.url)) event.preventDefault();
  });
  content.on('will-attach-webview', event=>event.preventDefault());
  window.loadURL(APP_URL);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', ()=>{
    const window = BrowserWindow.getAllWindows()[0];
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });

  app.whenReady().then(()=>{
    const localSession = session.defaultSession;
    localSession.setPermissionRequestHandler((_content, _permission, callback)=>callback(false));
    localSession.setPermissionCheckHandler(()=>false);
    localSession.webRequest.onBeforeRequest((request, callback)=>{
      if (request.resourceType === 'mainFrame') callback({cancel:request.url !== APP_URL});
      else if (request.resourceType === 'subFrame') callback({cancel:!isEmbedUrl(request.url)});
      else callback({});
    });

    // Serve bundled assets at a secure origin inside Chromium, without binding a port.
    localSession.protocol.handle('https', async request=>{
      const asset = resources.get(request.url);
      if (asset) {
        const body = await readFile(path.join(__dirname, '..', 'dist', asset[0]));
        return new Response(body, {headers:{'Content-Type':asset[1], 'X-Content-Type-Options':'nosniff'}});
      }
      if (new URL(request.url).origin === new URL(APP_URL).origin) return new Response(null, {status:404});
      const options = {bypassCustomProtocolHandlers:true};
      if (isEmbedUrl(request.url)) {
        // Forward the app identity explicitly because net.fetch starts a new request.
        options.headers = new Headers(request.headers);
        options.headers.set('Referer', new URL('/', APP_URL).href);
      }
      return net.fetch(request, options);
    });
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', ()=>{ if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });

  app.on('window-all-closed', ()=>{ if (process.platform !== 'darwin') app.quit(); });
}
