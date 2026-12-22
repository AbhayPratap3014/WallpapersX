const el=id=>document.getElementById(id);
const local=browser.storage.local;
const report=text=>el('info').textContent=text;
const input=id=>el(id).value.trim().replace(/^"(.*)"$/,'$1');
function displayRule(){
  const downloads=el('scope').value==='downloads';
  el('directory').hidden=!downloads;
}
async function refresh(){
  const [ok,state]=await Promise.all([access(),local.get(defaults)]);
  const ready=!!state.path && !!state.target && (state.scope==='local'||!!state.folder);
  el('open').disabled=!ok||!ready;
  el('permission').textContent=ok?'File access allowed':'In about:addons, open Permissions and data and allow access to local files.';
  el('permission').classList.toggle('warning',!ok);
  el('status').textContent=ok&&ready?'ALWAYS ON':'SETUP';
}
async function init(){
  const state=await local.get(defaults);
  for(const field of ['target','path','scope','folder'])el(field).value=state[field];
  if(!state.folder && state.scope==='downloads')el('directory').open=true;
  if(!state.path)report('Paste the full path of your saved PDF, then click Save Settings. Until then, original files open normally.');
  displayRule();
  await refresh();
  const [tab]=await browser.tabs.query({active:true,currentWindow:true});
  if(!isSavedFile(tab?.url,state.path))return;
  el('viewing').hidden=false;
  el('current').textContent=state.path;
  const key=sessionKey(tab.id);
  const item=(await browser.storage.session.get(key))[key];
  if(item?.destination!==state.path || !filename(item.source))return;
  el('original').hidden=false;
  el('original').textContent='Open original once · '+filename(item.source);
  el('original').onclick=async()=>{
    try{
      if(!isSavedFile((await browser.tabs.get(tab.id)).url,state.path))throw Error('The tab changed. Reopen the popup.');
      await openOriginal(tab.id,item.source);
      window.close();
    }catch(e){report(e.message)}
  };
}
window.addEventListener('focus',refresh);
el('scope').onchange=()=>{displayRule();report('Click Save Settings to apply this rule.')};
el('save').onclick=async()=>{
  try{
    const target=input('target');
    if(!validTarget(target))throw Error('Enter a PDF filename including .pdf, without a folder path.');
    const path=input('path'),scope=el('scope').value;
    if(!path)throw Error('Paste the full path of your saved PDF.');
    await verify(path);
    const settings={target,path,scope};
    if(scope==='downloads')settings.folder=normalizeFolder(input('folder'));
    await local.set(settings);
    await refresh();
    report('PDF verified and settings saved.');
  }catch(e){report(e.message)}
};
async function openCopy(test){
  try{
    const state=await local.get(defaults);
    const path=test?input('path'):state.path;
    if(!path)throw Error('Paste the full path of your saved PDF.');
    if(test && shouldSwitch(fileURL(path),state))
      throw Error('Save the new PDF path before testing it.');
    const url=await verify(path);
    report('Saved copy · '+path);
    await browser.tabs.create({url});
  }catch(e){report(e.message)}
}
el('test').onclick=()=>openCopy(true);
el('open').onclick=()=>openCopy(false);
init().catch(e=>report(e.message));
