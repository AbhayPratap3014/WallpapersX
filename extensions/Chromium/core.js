const defaults={"target":"AWS Certified Cloud Practitioner.pdf","scope":"downloads","folder":"","path":""};
function validTarget(name){
  return typeof name==='string' && name===name.trim() && /^.+\.pdf$/i.test(name) && !/[<>:"/\\|?*\x00-\x1f]/.test(name);
}
function matches(name,target){
  if(!validTarget(target))return false;
  const base=target.slice(0,-4).toLowerCase();
  const candidate=name.toLowerCase();
  return candidate.startsWith(base) && /^(?: ?\([0-9]+\))?\.pdf$/.test(candidate.slice(base.length));
}
function filename(url){
  try{
    const u=new URL(url);
    if(u.protocol==='file:' && !u.host && /^\/[a-z]:\//i.test(u.pathname) && !/%2f|%5c|%00/i.test(u.pathname))
      return decodeURIComponent(u.pathname.split('/').pop());
  }catch{}
  return '';
}
function fileURL(path){
  const parts=path.replaceAll('\\','/').split('/');
  const drive=parts.shift();
  if(!/^[a-z]:$/i.test(drive)||parts.some(p=>!p||/[<>:"|?*\x00-\x1f]|[. ]$/.test(p))||!/^.+\.pdf$/i.test(parts.at(-1)))
    throw Error('Enter an absolute Windows path to a PDF on a local drive.');
  return 'file:///'+drive+'/'+parts.map(encodeURIComponent).join('/');
}
// A saved file can have the exact target name. Compare the entire local path,
// ignoring Windows casing, URL encoding differences and viewer fragments.
function isSavedFile(url,path){
  if(!filename(url)||!path)return false;
  try{
    const key=href=>decodeURIComponent(new URL(href).pathname).toLowerCase();
    return key(url)===key(fileURL(path));
  }catch{return false}
}
function normalizeFolder(folder){
  const path=folder.trim().replaceAll('/','\\').replace(/\\+$/,'');
  if(!/^[a-z]:\\/i.test(path))throw Error('Enter the full path of a Downloads folder.');
  fileURL(path+'\\check.pdf');
  return path;
}
function shouldSwitch(url,state){
  const name=filename(url);
  if(!state.path || !/\.pdf$/i.test(name) || isSavedFile(url,state.path))return false;
  if(!matches(name,state.target))return false;
  if(state.scope==='local')return true;
  if(state.scope!=='downloads')return false;
  try{
    const folder=normalizeFolder(state.folder).replaceAll('\\','/').toLowerCase();
    const file=decodeURIComponent(new URL(url).pathname).toLowerCase();
    return file.startsWith('/'+folder+'/');
  }catch{return false}
}
const sessionKey=id=>'switch-'+id;
async function openOriginal(id,source){
  if(!/\.pdf$/i.test(filename(source)))throw Error('The original PDF is unavailable.');
  const key=sessionKey(id);
  await chrome.storage.session.set({[key]:{source,onceUntil:Date.now()+10000}});
  try{
    await chrome.tabs.update(id,{url:source});
  }catch(error){
    await chrome.storage.session.remove(key);
    throw error;
  }
}
const access=()=>new Promise(resolve=>chrome.extension.isAllowedFileSchemeAccess(resolve));
async function verify(path){
  const url=fileURL(path);
  if(!await access())throw Error('In extension details, turn on Allow access to file URLs.');
  try{
    const response=await fetch(url,{cache:'no-store'});
    if(!response.ok) throw Error();
    const reader=response.body.getReader();
    const {value}=await reader.read();
    await reader.cancel();
    if(!new TextDecoder().decode(value?.slice(0,1024)).includes('%PDF-'))throw Error();
    return url;
  }catch{throw Error('Saved PDF missing, unreadable or invalid. Check the path and file access.')}
}
