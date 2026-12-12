'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {useDropzone} from 'react-dropzone';
import {
  ArrowUp,Check,Copy,FileText,LogOut,Menu,PanelLeftClose,PanelLeftOpen,
  PanelRightClose,PanelRightOpen,Paperclip,Pencil,Plus,RotateCcw,Search,
  Trash2,Upload,X
} from 'lucide-react';
import {Citation,ResolvedCitation,resolveMessageCitations} from './citations';
import {SafeMarkdown} from './markdown';
import {ThemeCycleButton,ThemeSegmented,useThemeMode} from '../theme';

const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:5000';
type Doc={_id:string;title:string;status:string;activeVersionId?:string};
type Message={role:'user'|'assistant';content:string;citations?:Citation[]};
type Conversation={_id:string;title:string;documentIds?:string[]};

function Mark(){return <svg className="optical-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><path d="M7 12h10"/></svg>}

function AssistantMessage({
  message,idPrefix,canRegenerate,busy,onRegenerate
}:{
  message:Message;idPrefix:string;canRegenerate:boolean;busy:boolean;onRegenerate:()=>void;
}){
  const [open,setOpen]=useState<ResolvedCitation|null>(null);
  const [copied,setCopied]=useState(false);
  const wrapRef=useRef<HTMLElement>(null);
  const {byIndex,list}=useMemo(()=>resolveMessageCitations(message.content,message.citations),[message.content,message.citations]);

  useEffect(()=>{
    if(!open)return;
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(null)};
    const onDown=(e:MouseEvent)=>{if(wrapRef.current&&!wrapRef.current.contains(e.target as Node))setOpen(null)};
    document.addEventListener('keydown',onKey);
    document.addEventListener('mousedown',onDown);
    return()=>{document.removeEventListener('keydown',onKey);document.removeEventListener('mousedown',onDown)};
  },[open]);

  const popId=`${idPrefix}-cite-popover`;
  const toggle=(c:ResolvedCitation)=>setOpen(cur=>cur?.index===c.index?null:c);
  const referencedInText=useMemo(()=>{
    const set=new Set<number>();
    const re=/\[(\d+)\]/g;let m:RegExpExecArray|null;
    while((m=re.exec(message.content))!==null)set.add(Number(m[1]));
    return list.filter(c=>!set.has(c.index));
  },[message.content,list]);

  async function copyAnswer(){
    try{await navigator.clipboard.writeText(message.content);setCopied(true);setTimeout(()=>setCopied(false),1500)}catch{setCopied(false)}
  }

  const renderCite=(c:ResolvedCitation,key:string)=>(
    <button
      key={key}
      type="button"
      className={open?.index===c.index?'inline-cite active':'inline-cite'}
      aria-expanded={open?.index===c.index}
      aria-controls={open?.index===c.index?popId:undefined}
      aria-label={`Citation ${c.index}: ${c.documentName}, page ${c.page}`}
      title={`${c.documentName} · p. ${c.page}`}
      onClick={()=>toggle(c)}
    >
      {c.index}
    </button>
  );

  return (
    <article ref={wrapRef} className="message assistant-message">
      <SafeMarkdown content={message.content} byIndex={byIndex} renderCite={renderCite} />
      {referencedInText.length>0 ? (
        <div className="inline-cite-fallback">{referencedInText.map(c=>renderCite(c,`fb-${c.index}`))}</div>
      ) : null}
      {open ? (
        <div id={popId} className="cite-popover" role="dialog" aria-label={`Citation ${open.index} source`}>
          <div className="cite-popover-head">
            <span className="cite-popover-page">Page {open.page}</span>
            <strong title={open.documentName}>{open.documentName}</strong>
            <button type="button" className="icon-button" aria-label="Close citation" title="Close" onClick={()=>setOpen(null)}>
              <X size={14}/>
            </button>
          </div>
          <blockquote className="cite-popover-excerpt">{open.excerpt}</blockquote>
        </div>
      ) : null}
      <div className="message-actions">
        <button type="button" className="msg-action" onClick={copyAnswer} title="Copy answer" aria-label="Copy answer">
          {copied ? <Check size={14}/> : <Copy size={14}/>}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
        {canRegenerate ? (
          <button type="button" className="msg-action" disabled={busy} onClick={onRegenerate} title="Regenerate answer" aria-label="Regenerate answer">
            <RotateCcw size={14}/>
            <span>Regenerate</span>
          </button>
        ) : null}
      </div>
    </article>
  );
}

export default function Workspace(){
  const theme=useThemeMode();
  const [docs,setDocs]=useState<Doc[]>([]);
  const [conversations,setConversations]=useState<Conversation[]>([]);
  const [conversationId,setConversationId]=useState('');
  const [messages,setMessages]=useState<Message[]>([]);
  const [question,setQuestion]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [chatError,setChatError]=useState('');
  const [confirmDelete,setConfirmDelete]=useState('');
  const [confirmDocDelete,setConfirmDocDelete]=useState('');
  const [renamingId,setRenamingId]=useState('');
  const [renameText,setRenameText]=useState('');
  const [convSearch,setConvSearch]=useState('');
  const [editingIndex,setEditingIndex]=useState<number|null>(null);
  const [editDraft,setEditDraft]=useState('');
  const [copiedUserIdx,setCopiedUserIdx]=useState<number|null>(null);
  const [replaceId,setReplaceId]=useState('');
  const [leftOpen,setLeftOpen]=useState(true);
  const [rightOpen,setRightOpen]=useState(true);
  const [drawer,setDrawer]=useState(false);
  const [libraryDrawer,setLibraryDrawer]=useState(false);
  const [mobileTab,setMobileTab]=useState<'chat'|'library'>('chat');
  const [aiConfig,setAiConfig]=useState<{provider:'gemini'|'groq';fallbackAvailable:boolean}>({provider:'gemini',fallbackAvailable:false});
  const [provider,setProvider]=useState<'gemini'|'groq'>('gemini');
  const [allowFallback,setAllowFallback]=useState(false);
  const [canRetryFallback,setCanRetryFallback]=useState(false);
  const [selected,setSelected]=useState<string[]>([]);
  const [showScroll,setShowScroll]=useState(false);

  const fileRef=useRef<HTMLInputElement>(null),replaceRef=useRef<HTMLInputElement>(null),threadRef=useRef<HTMLDivElement>(null),textareaRef=useRef<HTMLTextAreaElement>(null);
  const nearBottom=useRef(true),activeConversation=useRef(''),previousDocs=useRef<Doc[]>([]),requestGeneration=useRef(0);

  const readyDocs=useMemo(()=>docs.filter(d=>d.status==='ready'),[docs]);
  const readyCount=readyDocs.length;
  const selectedReady=useMemo(()=>docs.filter(d=>(d.status==='ready'||(d.status==='processing'&&d.activeVersionId))&&selected.includes(d._id)),[docs,selected]);
  const filteredConversations=useMemo(()=>{
    const q=convSearch.trim().toLowerCase();
    return q ? conversations.filter(c=>c.title.toLowerCase().includes(q)) : conversations;
  },[conversations,convSearch]);

  const suggestedPrompts=useMemo(()=>{
    const pool=selectedReady.length?selectedReady:readyDocs;
    if(!pool.length)return [];
    const first=pool[0].title;
    const list=[`Summarize the key points in ${first}`,`What rules, numbers, or dates are stated in ${first}?`];
    if(pool.length>1)list.push(`Compare the main findings across my ${pool.length} documents`);
    return list;
  },[selectedReady,readyDocs]);

  const load=useCallback(async()=>{
    const [d,c,ai]=await Promise.all([
      fetch(`${API}/api/documents`,{credentials:'include'}),
      fetch(`${API}/api/conversations`,{credentials:'include'}),
      fetch(`${API}/api/ai-config`,{credentials:'include'})
    ]);
    if(d.status===401||c.status===401||ai.status===401){location.href='/';return}
    if(d.ok){
      const list:Doc[]=await d.json();
      setDocs(list);
      setSelected(old=>old.filter(id=>list.some(x=>x._id===id&&x.status!=='deleted')));
      if(activeConversation.current&&previousDocs.current.some(x=>{const y=list.find(doc=>doc._id===x._id);return y&&x.activeVersionId!==y.activeVersionId})){
        const m=await fetch(`${API}/api/conversations/${activeConversation.current}/messages`,{credentials:'include'});
        if(m.status===401){location.href='/';return}
        if(m.ok)setMessages(await m.json());
      }
      previousDocs.current=list;
    }
    if(c.ok)setConversations(await c.json());
    if(ai.ok){
      const cfg=await ai.json();
      setAiConfig(cfg);
      setProvider(p=>cfg.fallbackAvailable?p:cfg.provider);
    }
  },[]);

  useEffect(()=>{load()},[load]);
  useEffect(()=>{
    if(!docs.some(d=>d.status==='processing'))return;
    const id=setInterval(load,3000);
    return()=>clearInterval(id);
  },[docs,load]);

  useEffect(()=>{
    if(nearBottom.current)threadRef.current?.scrollTo({top:threadRef.current.scrollHeight,behavior:'smooth'});
  },[messages,busy]);

  useEffect(()=>{
    const el=textareaRef.current;
    if(!el)return;
    el.style.height='auto';
    el.style.height=`${Math.min(el.scrollHeight,160)}px`;
  },[question]);

  async function upload(file?:File,id?:string){
    if(!file)return;
    if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')){setError('Only PDF files are accepted');return}
    setBusy(true);setError('');setNotice('Uploading PDF…');
    const f=new FormData();f.append('file',file);
    try{
      const r=await fetch(`${API}/api/documents${id?`/${id}/versions`:''}`,{method:'POST',credentials:'include',body:f});
      if(r.status===401){location.href='/';return}
      const data=await r.json().catch(()=>null);
      if(!r.ok)throw new Error(data?.error||'Upload failed');
      setNotice('PDF uploaded. Indexing will appear as Ready.');
      await load();
    }catch(e){
      setNotice('');
      setError(e instanceof Error?e.message:'Upload failed');
    }finally{setBusy(false)}
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onDrop=useCallback((files:File[])=>upload(files[0]),[]);
  const drop=useDropzone({onDrop,accept:{'application/pdf':['.pdf']},multiple:false,maxSize:20*1024*1024,onDropRejected:rej=>{
    const code=rej[0]?.errors[0]?.code;
    setError(code==='file-too-large'?'PDF exceeds the 20 MB upload limit':'Only PDF files up to 20 MB are accepted');
  }});

  async function loadConversation(id:string){
    const r=await fetch(`${API}/api/conversations/${id}/messages`,{credentials:'include'});
    if(r.status===401){location.href='/';return}
    if(!r.ok)return;
    requestGeneration.current++;
    activeConversation.current=id;
    setChatError('');setCanRetryFallback(false);setEditingIndex(null);
    setConversationId(id);
    setSelected(conversations.find(c=>c._id===id)?.documentIds||[]);
    setMessages(await r.json());
    nearBottom.current=true;setShowScroll(false);setMobileTab('chat');
  }

  function newConversation(){
    requestGeneration.current++;
    activeConversation.current='';
    setChatError('');setCanRetryFallback(false);setEditingIndex(null);
    setConversationId('');setMessages([]);setQuestion('');setMobileTab('chat');
    nearBottom.current=true;setShowScroll(false);setDrawer(false);
  }

  async function saveRename(id:string){
    const title=renameText.trim();
    if(!title){setRenamingId('');return}
    const r=await fetch(`${API}/api/conversations/${id}`,{method:'PATCH',credentials:'include',headers:{'content-type':'application/json'},body:JSON.stringify({title})});
    if(r.status===401){location.href='/';return}
    if(r.ok){
      const updated=await r.json();
      setConversations(cs=>cs.map(c=>c._id===id?{...c,title:updated.title}:c));
    }
    setRenamingId('');
  }

  async function deleteConversation(id:string){
    if(confirmDelete!==id){setConfirmDelete(id);return}
    const r=await fetch(`${API}/api/conversations/${id}`,{method:'DELETE',credentials:'include'});
    if(r.status===401){location.href='/';return}
    if(r.ok){setConversations(c=>c.filter(x=>x._id!==id));if(id===conversationId)newConversation()}
    setConfirmDelete('');
  }

  async function deleteDocument(id:string){
    if(confirmDocDelete!==id){setConfirmDocDelete(id);return}
    setConfirmDocDelete('');
    const r=await fetch(`${API}/api/documents/${id}`,{method:'DELETE',credentials:'include'});
    if(r.status===401){location.href='/';return}
    if(r.ok){
      setDocs(d=>d.filter(x=>x._id!==id));
      setSelected(s=>s.filter(x=>x!==id));
      setMessages(m=>m.map(x=>x.citations?.some(c=>c.documentId===id)?{...x,content:'This answer was invalidated because a cited document was deleted.',citations:[]}:x));
      if(activeConversation.current){
        const m=await fetch(`${API}/api/conversations/${activeConversation.current}/messages`,{credentials:'include'});
        if(m.ok)setMessages(await m.json());
      }
      setNotice('Document deleted');
    }else setError('Could not delete document');
  }

  async function submitChat(opts?:{text?:string;consentFallback?:boolean;truncateFrom?:number}){
    const rawText=opts?.text!==undefined?opts.text:question;
    const text=rawText.trim();
    const docIds=selectedReady.map(d=>d._id);
    if(!text||busy||docIds.length===0)return;
    const prevMessages=messages;
    const baseMessages=opts?.truncateFrom!==undefined?messages.slice(0,opts.truncateFrom):messages;
    const optimistic=[...baseMessages,{role:'user' as const,content:text}];
    if(opts?.text===undefined)setQuestion('');
    setEditingIndex(null);
    setBusy(true);setChatError('');setCanRetryFallback(false);
    const generation=++requestGeneration.current;
    setMessages(optimistic);
    try{
      const r=await fetch(`${API}/api/chat`,{
        method:'POST',credentials:'include',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({
          question:text,
          conversationId:conversationId||undefined,
          documentIds:docIds,
          provider,
          allowFallback:Boolean(opts?.consentFallback||allowFallback),
          ...(opts?.truncateFrom!==undefined?{truncateFrom:opts.truncateFrom}:{})
        })
      });
      if(r.status===401){location.href='/';return}
      const data=await r.json().catch(()=>({}));
      if(!r.ok){
        if(generation===requestGeneration.current&&data?.fallbackAvailable)setCanRetryFallback(true);
        throw new Error(data?.error||'Could not answer');
      }
      if(generation!==requestGeneration.current)return;
      activeConversation.current=data.conversationId;
      setConversationId(data.conversationId);
      setMessages([...optimistic,{role:'assistant',content:data.answer,citations:data.citations||[]}]);
      await load();
    }catch(e){
      if(generation===requestGeneration.current){
        setMessages(prevMessages);
        if(opts?.text===undefined)setQuestion(text);
        setChatError(e instanceof Error?e.message:'Could not answer');
      }
    }finally{setBusy(false)}
  }

  async function ask(e:React.FormEvent){e.preventDefault();await submitChat()}

  async function copyUserQuestion(text:string,idx:number){
    try{await navigator.clipboard.writeText(text);setCopiedUserIdx(idx);setTimeout(()=>setCopiedUserIdx(cur=>cur===idx?null:cur),1500)}catch{setCopiedUserIdx(null)}
  }

  async function signOut(){await fetch(`${API}/api/auth/logout`,{method:'POST',credentials:'include'});location.href='/'}

  const activeTitle=conversations.find(c=>c._id===conversationId)?.title||'New conversation';
  const shellClass=['workspace-shell',!leftOpen?'left-collapsed':'',!rightOpen?'right-collapsed':''].filter(Boolean).join(' ');

  return (
    <main className={shellClass}>
      <aside className={drawer?'left-rail open':'left-rail'} aria-label="Conversation history">
        <div className="rail-brand">
          <Mark/><span>ViralLens</span>
          <button type="button" className="icon-button mobile-close" onClick={()=>setDrawer(false)} aria-label="Close menu" title="Close menu"><X size={16}/></button>
        </div>
        <div className="rail-action">
          <button type="button" className="secondary-button wide" onClick={newConversation}><Plus size={16}/>New conversation</button>
          <div className="conv-search">
            <Search size={14}/>
            <input id="conv-search" type="search" aria-label="Search conversations" placeholder="Search conversations" value={convSearch} onChange={e=>setConvSearch(e.target.value)}/>
            {convSearch ? <button type="button" className="icon-button" aria-label="Clear search" onClick={()=>setConvSearch('')}><X size={12}/></button> : null}
          </div>
        </div>
        <div className="history">
          <div className="history-label">Conversations</div>
          {filteredConversations.length===0 ? (
            <p className="empty-history">{convSearch?'No matching conversations.':'No conversations yet.'}</p>
          ) : filteredConversations.map(c=>(
            <div className={c._id===conversationId?'conversation-row active':'conversation-row'} key={c._id}>
              {renamingId===c._id ? (
                <form className="rename-form" onSubmit={e=>{e.preventDefault();saveRename(c._id)}}>
                  <input
                    aria-label="Rename conversation"
                    autoFocus
                    maxLength={80}
                    value={renameText}
                    onChange={e=>setRenameText(e.target.value)}
                    onKeyDown={e=>{if(e.key==='Escape')setRenamingId('')}}
                    onBlur={()=>saveRename(c._id)}
                  />
                </form>
              ) : (
                <>
                  <button type="button" className="conversation-title" title={c.title} onClick={()=>{loadConversation(c._id);setDrawer(false)}}>{c.title}</button>
                  <div className="conversation-actions">
                    <button type="button" className="icon-button conversation-edit" title="Rename conversation" aria-label={`Rename ${c.title}`} onClick={()=>{setRenamingId(c._id);setRenameText(c.title);setConfirmDelete('')}}><Pencil size={13}/></button>
                    <button type="button" className="icon-button conversation-delete" title="Delete conversation" aria-label={confirmDelete===c._id?'Confirm delete':`Delete ${c.title}`} onClick={()=>deleteConversation(c._id)}><Trash2 size={13}/></button>
                  </div>
                </>
              )}
              {confirmDelete===c._id ? (
                <span className="confirm-inline" role="dialog" aria-label="Confirm delete conversation">
                  <button type="button" onClick={()=>deleteConversation(c._id)}>Confirm</button>
                  <button type="button" onClick={()=>setConfirmDelete('')}>Cancel</button>
                </span>
              ) : null}
            </div>
          ))}
        </div>
        <div className="rail-footer">
          <ThemeSegmented mode={theme.mode} setMode={theme.setMode}/>
          <button type="button" className="secondary-button wide" onClick={signOut}><LogOut size={16}/>Sign out</button>
        </div>
      </aside>

      {(drawer||libraryDrawer) ? <button type="button" className="drawer-backdrop" aria-label="Close drawer" onClick={()=>{setDrawer(false);setLibraryDrawer(false)}}/> : null}

      <section className="center-pane">
        <header className="workspace-top">
          <div className="top-left">
            <button type="button" className="icon-button mobile-menu" aria-label="Open menu" title="Open menu" onClick={()=>setDrawer(true)}><Menu size={18}/></button>
            <button type="button" className="icon-button desktop-rail-toggle" aria-label={leftOpen?'Collapse conversations':'Expand conversations'} title={leftOpen?'Hide conversations':'Show conversations'} aria-expanded={leftOpen} onClick={()=>setLeftOpen(v=>!v)}>
              {leftOpen ? <PanelLeftClose size={16}/> : <PanelLeftOpen size={16}/>}
            </button>
            {!leftOpen ? <Mark/> : null}
            <strong title={activeTitle}>{activeTitle}</strong>
          </div>
          <div className="top-right">
            <span className="mono ready-count">{readyCount} ready</span>
            <ThemeCycleButton mode={theme.mode} setMode={theme.setMode} resolved={theme.resolved}/>
            <button type="button" className="secondary-button tablet-library-toggle" onClick={()=>setLibraryDrawer(v=>!v)}>
              Library ({docs.length})
            </button>
            <button type="button" className="icon-button desktop-rail-toggle" aria-label={rightOpen?'Collapse library':'Expand library'} title={rightOpen?'Hide library':'Show library'} aria-expanded={rightOpen} onClick={()=>setRightOpen(v=>!v)}>
              {rightOpen ? <PanelRightClose size={16}/> : <PanelRightOpen size={16}/>}
            </button>
            <div className="mobile-tabs">
              <button type="button" className={mobileTab==='chat'?'active':''} onClick={()=>setMobileTab('chat')}>Chat</button>
              <button type="button" className={mobileTab==='library'?'active':''} onClick={()=>setMobileTab('library')}>Library ({docs.length})</button>
            </div>
          </div>
        </header>

        <div
          className={mobileTab==='library'?'thread hidden-mobile':'thread'}
          ref={threadRef}
          onScroll={e=>{
            const el=e.currentTarget;
            const near=el.scrollHeight-el.scrollTop-el.clientHeight<100;
            nearBottom.current=near;
            setShowScroll(!near);
          }}
        >
          {messages.length===0 ? (
            <div className="empty-thread">
              <FileText size={20}/>
              <h1>{docs.length?'Ask across your documents':'Upload a PDF to begin'}</h1>
              <p>{docs.length?`Questions search your selected ready documents (${readyCount} ready) and cite exact supporting pages.`:'Your documents stay scoped to your account, and answers cite exact source pages.'}</p>
              {docs.length&&readyCount===0 ? (
                <div className="status-note">Indexing your uploaded PDF. Asking unlocks when status turns Ready.</div>
              ) : docs.length===0 ? (
                <div {...drop.getRootProps({className:'dropzone'})}>
                  <input {...drop.getInputProps()}/>
                  <FileText size={18}/>
                  <span>Drop a PDF here, or choose a file</span>
                  <small>PDF up to 20 MB</small>
                  <button type="button" className="primary-button" onClick={e=>{e.stopPropagation();fileRef.current?.click()}}><Upload size={14}/>Upload PDF</button>
                </div>
              ) : (
                <div className="suggestions" aria-label="Suggested questions">
                  {suggestedPrompts.map(prompt=>(
                    <button
                      key={prompt}
                      type="button"
                      className="suggestion-chip"
                      onClick={()=>{
                        if(selectedReady.length===0)setSelected(readyDocs.map(d=>d._id));
                        setQuestion(prompt);
                        textareaRef.current?.focus();
                      }}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
              <p className="privacy">
                {provider==='groq'
                  ?'PDFs are indexed via Gemini. Questions and retrieved excerpts are answered via Groq.'
                  :aiConfig.fallbackAvailable
                    ?'PDFs are indexed via Gemini. Questions and excerpts are sent to Gemini, or to Groq only when selected or consented on quota limit.'
                    :'Uploaded text is sent to Gemini for indexing and answers.'}
              </p>
            </div>
          ) : (
            <div className="message-column">
              {messages.map((m,i)=>m.role==='user' ? (
                <article className="message user-message" key={`${i}-${m.role}`}>
                  {editingIndex===i ? (
                    <form className="edit-question-form" onSubmit={e=>{e.preventDefault();submitChat({text:editDraft,truncateFrom:i})}}>
                      <textarea aria-label="Edit question" rows={2} value={editDraft} onChange={e=>setEditDraft(e.target.value)}/>
                      <div className="edit-actions">
                        <button type="button" className="ghost-button" onClick={()=>setEditingIndex(null)}>Cancel</button>
                        <button type="submit" className="primary-button compact" disabled={busy||!editDraft.trim()||selectedReady.length===0}>Save and send</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p>{m.content}</p>
                      <div className="message-actions user-actions">
                        <button type="button" className="msg-action" title="Copy question" aria-label="Copy question" onClick={()=>copyUserQuestion(m.content,i)}>
                          {copiedUserIdx===i ? <Check size={13}/> : <Copy size={13}/>}
                        </button>
                        {selectedReady.length>0 ? (
                          <button type="button" className="msg-action" title="Edit question" aria-label="Edit question" disabled={busy} onClick={()=>{setEditingIndex(i);setEditDraft(m.content)}}>
                            <Pencil size={13}/>
                          </button>
                        ) : null}
                      </div>
                    </>
                  )}
                </article>
              ) : (
                <AssistantMessage
                  key={`${i}-${m.role}`}
                  message={m}
                  idPrefix={`msg-${i}`}
                  busy={busy}
                  canRegenerate={i===messages.length-1 && i>0 && messages[i-1]?.role==='user' && selectedReady.length>0}
                  onRegenerate={()=>submitChat({text:messages[i-1].content,truncateFrom:i-1})}
                />
              ))}
              {busy ? (
                <article className="message assistant-message pending" aria-live="polite">
                  <p><span className="typing-dots" aria-hidden="true"><i/><i/><i/></span>Searching document evidence…</p>
                </article>
              ) : null}
            </div>
          )}
          {showScroll ? (
            <button type="button" className="scroll-bottom" onClick={()=>{threadRef.current?.scrollTo({top:threadRef.current.scrollHeight,behavior:'smooth'});nearBottom.current=true;setShowScroll(false)}}>
              Scroll to bottom
            </button>
          ) : null}
        </div>

        {chatError ? (
          <div className="chat-error" role="alert">
            <span>{chatError} Your question is ready to retry.</span>
            <span className="chat-error-actions">
              {canRetryFallback ? <button type="button" onClick={()=>{setAllowFallback(true);submitChat({consentFallback:true})}}>Retry with Groq</button> : null}
              <button type="button" onClick={()=>submitChat()}>Retry question</button>
            </span>
          </div>
        ) : null}

        <form className={mobileTab==='library'?'composer hidden-mobile':'composer'} onSubmit={ask}>
          <div className="composer-box">
            <div className="selected-scope">
              {selectedReady.length ? `${selectedReady.length} selected: ${selectedReady.map(d=>d.title).join(' · ')}` : 'Select ready documents in Library'}
            </div>
            <textarea
              ref={textareaRef}
              id="chat-question"
              name="question"
              aria-label="Question"
              rows={1}
              value={question}
              disabled={busy||selectedReady.length===0}
              onChange={e=>setQuestion(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}
              placeholder={readyCount?'Ask a question about your selected documents':'Upload and index a PDF to ask a question'}
            />
            <div className="composer-bottom">
              <div className="composer-left-tools">
                <button type="button" className="icon-button" title="Attach PDF" aria-label="Attach PDF" disabled={busy} onClick={()=>fileRef.current?.click()}>
                  <Paperclip size={15}/>
                </button>
                <span className="composer-hint">Enter to send · Shift+Enter for new line</span>
                {(aiConfig.fallbackAvailable||aiConfig.provider==='groq') ? (
                  <span className="provider-controls">
                    {aiConfig.fallbackAvailable ? (
                      <select aria-label="Answer provider" value={provider} onChange={e=>setProvider(e.target.value as 'gemini'|'groq')}>
                        <option value="gemini">Gemini</option>
                        <option value="groq">Groq</option>
                      </select>
                    ) : null}
                    {provider==='gemini'&&aiConfig.fallbackAvailable ? (
                      <label title="Allow sending excerpts to Groq only if Gemini returns HTTP 429">
                        <input type="checkbox" checked={allowFallback} onChange={e=>setAllowFallback(e.target.checked)}/>
                        Fallback 429 to Groq
                      </label>
                    ) : null}
                  </span>
                ) : null}
              </div>
              <button type="submit" className="primary-button send-button" aria-label="Send message" title="Send message" disabled={busy||selectedReady.length===0||!question.trim()}>
                <ArrowUp size={16}/>
              </button>
            </div>
          </div>
        </form>
      </section>

      <aside className={libraryDrawer?'source-rail drawer-open':'source-rail'} aria-label="Document library">
        <header>
          <strong>Library</strong>
          <span className="mono">{docs.length} file{docs.length===1?'':'s'}</span>
          <button type="button" className="primary-button compact" onClick={()=>fileRef.current?.click()}><Upload size={14}/>Upload PDF</button>
          <button type="button" className="icon-button tablet-close" aria-label="Close library" title="Close library" onClick={()=>setLibraryDrawer(false)}><X size={16}/></button>
        </header>
        {(notice||error) ? (
          <div className={error?'notice error-notice':'notice'} role="status">
            <span>{error||notice}</span>
            <button type="button" className="icon-button" aria-label="Dismiss notice" onClick={()=>{setError('');setNotice('')}}><X size={14}/></button>
          </div>
        ) : null}
        <div className="compact-drop" {...drop.getRootProps()}>
          <input {...drop.getInputProps()} ref={fileRef}/>
          <span>Drop PDF here or click to upload (max 20 MB)</span>
        </div>
        <div className="scope-actions">
          <button type="button" disabled={readyCount===0} onClick={()=>setSelected(readyDocs.map(d=>d._id))}>Select all</button>
          <button type="button" disabled={selected.length===0} onClick={()=>setSelected([])}>Deselect all</button>
        </div>
        <div className="document-list">
          {docs.length===0 ? (
            <p className="empty-history">No PDFs uploaded yet.</p>
          ) : docs.map(d=>(
            <div className="document-row" key={d._id}>
              <div className="document-name">
                <input
                  type="checkbox"
                  aria-label={`Select ${d.title}`}
                  checked={selected.includes(d._id)}
                  disabled={d.status!=='ready'&&!(d.status==='processing'&&d.activeVersionId)}
                  onChange={e=>setSelected(s=>e.target.checked?[...s,d._id]:s.filter(id=>id!==d._id))}
                />
                <span className="pdf-chip">PDF</span>
                <strong title={d.title}>{d.title}</strong>
              </div>
              <div className="document-meta">
                <span className={`status ${d.status}`}><i/>{d.status[0].toUpperCase()+d.status.slice(1)}</span>
                <span className="doc-actions">
                  <input ref={el=>{if(el&&replaceId===d._id)replaceRef.current=el}} hidden type="file" accept="application/pdf" onChange={e=>upload(e.target.files?.[0],d._id)}/>
                  <button type="button" className="ghost-button" onClick={()=>{setReplaceId(d._id);setTimeout(()=>replaceRef.current?.click(),0)}}>Replace</button>
                  <button type="button" className="ghost-button delete-button" onClick={()=>deleteDocument(d._id)}>{confirmDocDelete===d._id?'Confirm delete':'Delete'}</button>
                  {confirmDocDelete===d._id ? <button type="button" className="ghost-button" onClick={()=>setConfirmDocDelete('')}>Cancel</button> : null}
                </span>
              </div>
            </div>
          ))}
        </div>
        <footer>
          {provider==='groq'
            ?'PDFs are indexed via Gemini. Answers use Groq over ready documents only.'
            :aiConfig.fallbackAvailable
              ?'PDFs are indexed via Gemini. Answers use Gemini, or Groq only with explicit consent.'
              :'PDFs are processed by Gemini. Answers cite ready documents only.'}
        </footer>
      </aside>
    </main>
  );
}
