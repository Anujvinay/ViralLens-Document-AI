'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Menu, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { AssistantMessage } from '../../components/AssistantMessage';
import { BrandMark } from '../../components/BrandMark';
import { ChatComposer } from '../../components/ChatComposer';
import { ConversationSidebar } from '../../components/ConversationSidebar';
import { DocumentLibrary } from '../../components/DocumentLibrary';
import { EmptyThread } from '../../components/EmptyThread';
import { ThemeCycleButton } from '../../components/ThemeControls';
import { UserMessage } from '../../components/UserMessage';
import { useThemeMode } from '../../hooks/useThemeMode';
import {
  ApiRequestError,
  AuthExpiredError,
  deleteConversationById,
  deleteDocumentById,
  fetchConversationMessages,
  loadWorkspaceBootstrap,
  logout,
  renameConversationById,
  sendChatMessage,
  uploadPdf
} from '../../services/api';
import {
  isDocSelectable,
  type AiConfig,
  type AiProvider,
  type Conversation,
  type Doc,
  type Message
} from '../../types/workspace';

export default function Workspace() {
  const theme = useThemeMode();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [chatError, setChatError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');
  const [confirmDocDelete, setConfirmDocDelete] = useState('');
  const [renamingId, setRenamingId] = useState('');
  const [renameText, setRenameText] = useState('');
  const [convSearch, setConvSearch] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [copiedUserIdx, setCopiedUserIdx] = useState<number | null>(null);
  const [replaceId, setReplaceId] = useState('');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [libraryDrawer, setLibraryDrawer] = useState(false);
  const [mobileTab, setMobileTab] = useState<'chat' | 'library'>('chat');
  const [aiConfig, setAiConfig] = useState<AiConfig>({ provider: 'gemini', fallbackAvailable: false });
  const [provider, setProvider] = useState<AiProvider>('gemini');
  const [allowFallback, setAllowFallback] = useState(false);
  const [canRetryFallback, setCanRetryFallback] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [showScroll, setShowScroll] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const nearBottom = useRef(true);
  const activeConversation = useRef('');
  const previousDocs = useRef<Doc[]>([]);
  const requestGeneration = useRef(0);

  const readyDocs = useMemo(() => docs.filter(d => d.status === 'ready'), [docs]);
  const readyCount = readyDocs.length;
  const selectedReady = useMemo(
    () => docs.filter(d => isDocSelectable(d) && selected.includes(d._id)),
    [docs, selected]
  );

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    return q ? conversations.filter(c => c.title.toLowerCase().includes(q)) : conversations;
  }, [conversations, convSearch]);

  const suggestedPrompts = useMemo(() => {
    const pool = selectedReady.length ? selectedReady : readyDocs;
    if (!pool.length) return [];
    const first = pool[0].title;
    const prompts = [`Summarize the key points in ${first}`, `What rules, numbers, or dates are stated in ${first}?`];
    if (pool.length > 1) prompts.push(`Compare the main findings across my ${pool.length} documents`);
    return prompts;
  }, [selectedReady, readyDocs]);

  const load = useCallback(async () => {
    try {
      const [d, c, ai] = await loadWorkspaceBootstrap();
      if (d.ok) {
        const list: Doc[] = await d.json();
        setDocs(list);
        setSelected(old => old.filter(id => list.some(x => x._id === id && x.status !== 'deleted')));
        const versionChanged = previousDocs.current.some(prev => {
          const cur = list.find(doc => doc._id === prev._id);
          return cur && prev.activeVersionId !== cur.activeVersionId;
        });
        if (activeConversation.current && versionChanged) {
          const refreshed = await fetchConversationMessages(activeConversation.current);
          if (refreshed) setMessages(refreshed);
        }
        previousDocs.current = list;
      }
      if (c.ok) setConversations(await c.json());
      if (ai.ok) {
        const cfg: AiConfig = await ai.json();
        setAiConfig(cfg);
        setProvider(p => (cfg.fallbackAvailable ? p : cfg.provider));
      }
    } catch (err) {
      if (!(err instanceof AuthExpiredError)) throw err;
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!docs.some(d => d.status === 'processing')) return;
    const id = setInterval(() => void load(), 3000);
    return () => clearInterval(id);
  }, [docs, load]);

  useEffect(() => {
    if (nearBottom.current) threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [question]);

  const handleUpload = useCallback(
    async (file?: File, id?: string) => {
      if (!file) return;
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setError('Only PDF files are accepted');
        return;
      }
      setBusy(true);
      setError('');
      setNotice('Uploading PDF…');
      try {
        await uploadPdf(file, id);
        setNotice('PDF uploaded. Indexing will appear as Ready.');
        await load();
      } catch (e) {
        if (e instanceof AuthExpiredError) return;
        setNotice('');
        setError(e instanceof Error ? e.message : 'Upload failed');
      } finally {
        setBusy(false);
      }
    },
    [load]
  );

  const onDrop = useCallback((files: File[]) => void handleUpload(files[0]), [handleUpload]);
  const drop = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    multiple: false,
    maxSize: 20 * 1024 * 1024,
    onDropRejected: rej => {
      const code = rej[0]?.errors[0]?.code;
      setError(
        code === 'file-too-large' ? 'PDF exceeds the 20 MB upload limit' : 'Only PDF files up to 20 MB are accepted'
      );
    }
  });

  async function loadConversation(id: string) {
    try {
      const list = await fetchConversationMessages(id);
      if (!list) return;
      requestGeneration.current++;
      activeConversation.current = id;
      setChatError('');
      setCanRetryFallback(false);
      setEditingIndex(null);
      setConversationId(id);
      setSelected(conversations.find(c => c._id === id)?.documentIds || []);
      setMessages(list);
      nearBottom.current = true;
      setShowScroll(false);
      setMobileTab('chat');
    } catch (e) {
      if (!(e instanceof AuthExpiredError)) setChatError('Could not load conversation');
    }
  }

  function newConversation() {
    requestGeneration.current++;
    activeConversation.current = '';
    setChatError('');
    setCanRetryFallback(false);
    setEditingIndex(null);
    setConversationId('');
    setMessages([]);
    setQuestion('');
    setMobileTab('chat');
    nearBottom.current = true;
    setShowScroll(false);
    setDrawer(false);
  }

  async function saveRename(id: string) {
    const title = renameText.trim();
    if (!title) {
      setRenamingId('');
      return;
    }
    try {
      const updated = await renameConversationById(id, title);
      if (updated) setConversations(cs => cs.map(c => (c._id === id ? { ...c, title: updated.title } : c)));
    } finally {
      setRenamingId('');
    }
  }

  async function deleteConversation(id: string) {
    if (confirmDelete !== id) {
      setConfirmDelete(id);
      return;
    }
    if (await deleteConversationById(id)) {
      setConversations(c => c.filter(x => x._id !== id));
      if (id === conversationId) newConversation();
    }
    setConfirmDelete('');
  }

  async function deleteDocument(id: string) {
    if (confirmDocDelete !== id) {
      setConfirmDocDelete(id);
      return;
    }
    setConfirmDocDelete('');
    if (await deleteDocumentById(id)) {
      setDocs(d => d.filter(x => x._id !== id));
      setSelected(s => s.filter(x => x !== id));
      setMessages(m =>
        m.map(x =>
          x.citations?.some(c => c.documentId === id)
            ? { ...x, content: 'This answer was invalidated because a cited document was deleted.', citations: [] }
            : x
        )
      );
      if (activeConversation.current) {
        const refreshed = await fetchConversationMessages(activeConversation.current);
        if (refreshed) setMessages(refreshed);
      }
      setNotice('Document deleted');
    } else {
      setError('Could not delete document');
    }
  }

  async function submitChat(opts?: { text?: string; consentFallback?: boolean; truncateFrom?: number }) {
    const rawText = opts?.text !== undefined ? opts.text : question;
    const text = rawText.trim();
    const docIds = selectedReady.map(d => d._id);
    if (!text || busy || docIds.length === 0) return;

    const prevMessages = messages;
    const baseMessages = opts?.truncateFrom !== undefined ? messages.slice(0, opts.truncateFrom) : messages;
    const optimistic: Message[] = [...baseMessages, { role: 'user', content: text }];

    if (opts?.text === undefined) setQuestion('');
    setEditingIndex(null);
    setBusy(true);
    setChatError('');
    setCanRetryFallback(false);
    const generation = ++requestGeneration.current;
    setMessages(optimistic);

    try {
      const data = await sendChatMessage({
        question: text,
        conversationId: conversationId || undefined,
        documentIds: docIds,
        provider,
        allowFallback: Boolean(opts?.consentFallback || allowFallback),
        truncateFrom: opts?.truncateFrom
      });
      if (generation !== requestGeneration.current) return;
      activeConversation.current = data.conversationId;
      setConversationId(data.conversationId);
      setMessages([...optimistic, { role: 'assistant', content: data.answer, citations: data.citations || [] }]);
      await load();
    } catch (e) {
      if (e instanceof AuthExpiredError) return;
      if (generation === requestGeneration.current) {
        if (e instanceof ApiRequestError && e.fallbackAvailable) setCanRetryFallback(true);
        setMessages(prevMessages);
        if (opts?.text === undefined) setQuestion(text);
        setChatError(e instanceof Error ? e.message : 'Could not answer');
      }
    } finally {
      setBusy(false);
    }
  }

  async function copyUserQuestion(text: string, idx: number) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUserIdx(idx);
      setTimeout(() => setCopiedUserIdx(cur => (cur === idx ? null : cur)), 1500);
    } catch {
      setCopiedUserIdx(null);
    }
  }

  const activeTitle = conversations.find(c => c._id === conversationId)?.title || 'New conversation';
  const shellClass = ['workspace-shell', !leftOpen ? 'left-collapsed' : '', !rightOpen ? 'right-collapsed' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <main className={shellClass}>
      <ConversationSidebar
        open={drawer}
        conversations={filteredConversations}
        activeConversationId={conversationId}
        searchQuery={convSearch}
        renamingId={renamingId}
        renameText={renameText}
        confirmDeleteId={confirmDelete}
        themeMode={theme.mode}
        onCloseDrawer={() => setDrawer(false)}
        onNewConversation={newConversation}
        onSearchChange={setConvSearch}
        onSelectConversation={id => void loadConversation(id)}
        onStartRename={c => {
          setRenamingId(c._id);
          setRenameText(c.title);
          setConfirmDelete('');
        }}
        onRenameTextChange={setRenameText}
        onSaveRename={id => void saveRename(id)}
        onCancelRename={() => setRenamingId('')}
        onDeleteConversation={id => void deleteConversation(id)}
        onCancelDelete={() => setConfirmDelete('')}
        onSetTheme={theme.setMode}
        onSignOut={() =>
          void logout().finally(() => {
            location.href = '/';
          })
        }
      />

      {drawer || libraryDrawer ? (
        <button
          type="button"
          className="drawer-backdrop"
          aria-label="Close drawer"
          onClick={() => {
            setDrawer(false);
            setLibraryDrawer(false);
          }}
        />
      ) : null}

      <section className="center-pane">
        <header className="workspace-top">
          <div className="top-left">
            <button
              type="button"
              className="icon-button mobile-menu"
              aria-label="Open menu"
              title="Open menu"
              onClick={() => setDrawer(true)}
            >
              <Menu size={18} />
            </button>
            <button
              type="button"
              className="icon-button desktop-rail-toggle"
              aria-label={leftOpen ? 'Collapse conversations' : 'Expand conversations'}
              title={leftOpen ? 'Hide conversations' : 'Show conversations'}
              aria-expanded={leftOpen}
              onClick={() => setLeftOpen(v => !v)}
            >
              {leftOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
            {!leftOpen ? <BrandMark /> : null}
            <strong title={activeTitle}>{activeTitle}</strong>
          </div>
          <div className="top-right">
            <span className="mono ready-count">{readyCount} ready</span>
            <ThemeCycleButton mode={theme.mode} setMode={theme.setMode} resolved={theme.resolved} />
            <button
              type="button"
              className="secondary-button tablet-library-toggle"
              onClick={() => setLibraryDrawer(v => !v)}
            >
              Library ({docs.length})
            </button>
            <button
              type="button"
              className="icon-button desktop-rail-toggle"
              aria-label={rightOpen ? 'Collapse library' : 'Expand library'}
              title={rightOpen ? 'Hide library' : 'Show library'}
              aria-expanded={rightOpen}
              onClick={() => setRightOpen(v => !v)}
            >
              {rightOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
            </button>
            <div className="mobile-tabs">
              <button
                type="button"
                className={mobileTab === 'chat' ? 'active' : ''}
                onClick={() => setMobileTab('chat')}
              >
                Chat
              </button>
              <button
                type="button"
                className={mobileTab === 'library' ? 'active' : ''}
                onClick={() => setMobileTab('library')}
              >
                Library ({docs.length})
              </button>
            </div>
          </div>
        </header>

        <div
          className={mobileTab === 'library' ? 'thread hidden-mobile' : 'thread'}
          ref={threadRef}
          onScroll={e => {
            const el = e.currentTarget;
            const near = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
            nearBottom.current = near;
            setShowScroll(!near);
          }}
        >
          {messages.length === 0 ? (
            <EmptyThread
              docCount={docs.length}
              readyCount={readyCount}
              suggestedPrompts={suggestedPrompts}
              provider={provider}
              aiConfig={aiConfig}
              dropRootProps={drop.getRootProps({ className: 'dropzone' })}
              dropInputProps={drop.getInputProps()}
              onTriggerUpload={() => fileRef.current?.click()}
              onSelectSuggestion={prompt => {
                if (selectedReady.length === 0) setSelected(readyDocs.map(d => d._id));
                setQuestion(prompt);
                textareaRef.current?.focus();
              }}
            />
          ) : (
            <div className="message-column">
              {messages.map((m, i) =>
                m.role === 'user' ? (
                  <UserMessage
                    key={`${i}-${m.role}`}
                    content={m.content}
                    isEditing={editingIndex === i}
                    editDraft={editDraft}
                    copied={copiedUserIdx === i}
                    canEdit={selectedReady.length > 0}
                    busy={busy}
                    onCopy={() => void copyUserQuestion(m.content, i)}
                    onStartEdit={() => {
                      setEditingIndex(i);
                      setEditDraft(m.content);
                    }}
                    onChangeDraft={setEditDraft}
                    onCancelEdit={() => setEditingIndex(null)}
                    onSaveEdit={() => void submitChat({ text: editDraft, truncateFrom: i })}
                  />
                ) : (
                  <AssistantMessage
                    key={`${i}-${m.role}`}
                    message={m}
                    idPrefix={`msg-${i}`}
                    busy={busy}
                    canRegenerate={
                      i === messages.length - 1 && i > 0 && messages[i - 1]?.role === 'user' && selectedReady.length > 0
                    }
                    onRegenerate={() => void submitChat({ text: messages[i - 1].content, truncateFrom: i - 1 })}
                  />
                )
              )}
              {busy ? (
                <article className="message assistant-message pending" aria-live="polite">
                  <p>
                    <span className="typing-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    Searching document evidence…
                  </p>
                </article>
              ) : null}
            </div>
          )}
          {showScroll ? (
            <button
              type="button"
              className="scroll-bottom"
              onClick={() => {
                threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: 'smooth' });
                nearBottom.current = true;
                setShowScroll(false);
              }}
            >
              Scroll to bottom
            </button>
          ) : null}
        </div>

        {chatError ? (
          <div className="chat-error" role="alert">
            <span>{chatError} Your question is ready to retry.</span>
            <span className="chat-error-actions">
              {canRetryFallback ? (
                <button
                  type="button"
                  onClick={() => {
                    setAllowFallback(true);
                    void submitChat({ consentFallback: true });
                  }}
                >
                  Retry with Groq
                </button>
              ) : null}
              <button type="button" onClick={() => void submitChat()}>
                Retry question
              </button>
            </span>
          </div>
        ) : null}

        <ChatComposer
          hiddenMobile={mobileTab === 'library'}
          textareaRef={textareaRef}
          question={question}
          busy={busy}
          readyCount={readyCount}
          selectedReady={selectedReady}
          provider={provider}
          allowFallback={allowFallback}
          aiConfig={aiConfig}
          onChangeQuestion={setQuestion}
          onTriggerAttach={() => fileRef.current?.click()}
          onChangeProvider={setProvider}
          onChangeFallback={setAllowFallback}
          onSubmit={e => {
            e.preventDefault();
            void submitChat();
          }}
        />
      </section>

      <DocumentLibrary
        drawerOpen={libraryDrawer}
        docs={docs}
        readyCount={readyCount}
        selectedIds={selected}
        notice={notice}
        error={error}
        confirmDeleteId={confirmDocDelete}
        provider={provider}
        aiConfig={aiConfig}
        fileInputRef={fileRef}
        replaceInputRef={replaceRef}
        replaceId={replaceId}
        dropRootProps={drop.getRootProps()}
        dropInputProps={drop.getInputProps()}
        onCloseDrawer={() => setLibraryDrawer(false)}
        onDismissAlert={() => {
          setError('');
          setNotice('');
        }}
        onTriggerUpload={() => fileRef.current?.click()}
        onSelectAll={() => setSelected(readyDocs.map(d => d._id))}
        onDeselectAll={() => setSelected([])}
        onToggleSelect={(id, checked) => setSelected(s => (checked ? [...s, id] : s.filter(x => x !== id)))}
        onStartReplace={id => {
          setReplaceId(id);
          setTimeout(() => replaceRef.current?.click(), 0);
        }}
        onReplaceFile={(file, id) => void handleUpload(file, id)}
        onDeleteDoc={id => void deleteDocument(id)}
        onCancelDeleteDoc={() => setConfirmDocDelete('')}
      />
    </main>
  );
}
