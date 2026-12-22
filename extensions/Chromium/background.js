importScripts('core.js');
const local=chrome.storage.local;
chrome.runtime.onInstalled.addListener(async ({reason})=>{
  await local.remove('enabled');
  if(reason==='install' && !(await local.get(defaults)).path){
    await chrome.runtime.openOptionsPage();
  }
});
const session=chrome.storage.session;
chrome.tabs.onRemoved.addListener(id=>session.remove(sessionKey(id)));
chrome.tabs.onUpdated.addListener((id,change)=>{
  if(!change.url)return;
  handle(id,change.url).catch(()=>{ /* the tab may already be closed */ });
});
async function handle(id,url){
  const key=sessionKey(id);
  const [state,items]=await Promise.all([local.get(defaults),session.get(key)]);
  const item=items[key];
  const saved=isSavedFile(url,state.path);
  const originalOnce=item?.source===url && item.onceUntil>Date.now();
  if(saved || originalOnce || !shouldSwitch(url,state) || !await access()){
    if(item && !(saved && item.destination===state.path))await session.remove(key);
    await Promise.all([
      chrome.action.setBadgeText({tabId:id,text:saved?'COPY':null}),
      chrome.action.setTitle({tabId:id,title:saved?'Saved copy · '+state.path:''})
    ]);
    return;
  }
  // If the saved file has moved, leave the requested file open.
  let destination;
  try { destination=await verify(state.path); }
  catch {
    await session.remove(key);
    await chrome.action.setTitle({tabId:id,title:'Saved PDF unavailable. Showing original.'});
    return;
  }
  // Keep each clicked file in its own tab. Never write its URL to disk.
  const [tab,latest]=await Promise.all([chrome.tabs.get(id),local.get(defaults)]);
  if(tab.url!==url || (tab.pendingUrl && tab.pendingUrl!==url))return;
  if(latest.path!==state.path || !shouldSwitch(url,latest))return;
  await session.set({[key]:{source:url,destination:state.path}});
  try{
    // Navigate directly. Chrome displays the file's actual URL and title.
    await chrome.tabs.update(id,{url:destination});
  }catch(error){
    await session.remove(key);
    throw error;
  }
}
