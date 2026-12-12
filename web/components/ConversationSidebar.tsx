'use client';
import { LogOut, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Conversation, ThemeMode } from '../types/workspace';
import { BrandMark } from './BrandMark';
import { ThemeSegmented } from './ThemeControls';

export function ConversationSidebar({
  open,
  conversations,
  activeConversationId,
  searchQuery,
  renamingId,
  renameText,
  confirmDeleteId,
  themeMode,
  onCloseDrawer,
  onNewConversation,
  onSearchChange,
  onSelectConversation,
  onStartRename,
  onRenameTextChange,
  onSaveRename,
  onCancelRename,
  onDeleteConversation,
  onCancelDelete,
  onSetTheme,
  onSignOut
}: {
  open: boolean;
  conversations: Conversation[];
  activeConversationId: string;
  searchQuery: string;
  renamingId: string;
  renameText: string;
  confirmDeleteId: string;
  themeMode: ThemeMode;
  onCloseDrawer: () => void;
  onNewConversation: () => void;
  onSearchChange: (value: string) => void;
  onSelectConversation: (id: string) => void;
  onStartRename: (c: Conversation) => void;
  onRenameTextChange: (value: string) => void;
  onSaveRename: (id: string) => void;
  onCancelRename: () => void;
  onDeleteConversation: (id: string) => void;
  onCancelDelete: () => void;
  onSetTheme: (mode: ThemeMode) => void;
  onSignOut: () => void;
}) {
  return (
    <aside className={open ? 'left-rail open' : 'left-rail'} aria-label="Conversation history">
      <div className="rail-brand">
        <BrandMark />
        <span>ViralLens</span>
        <button
          type="button"
          className="icon-button mobile-close"
          onClick={onCloseDrawer}
          aria-label="Close menu"
          title="Close menu"
        >
          <X size={16} />
        </button>
      </div>
      <div className="rail-action">
        <button type="button" className="secondary-button wide" onClick={onNewConversation}>
          <Plus size={16} />
          New conversation
        </button>
        <div className="conv-search">
          <Search size={14} />
          <input
            id="conv-search"
            type="search"
            aria-label="Search conversations"
            placeholder="Search conversations"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
          />
          {searchQuery ? (
            <button type="button" className="icon-button" aria-label="Clear search" onClick={() => onSearchChange('')}>
              <X size={12} />
            </button>
          ) : null}
        </div>
      </div>
      <div className="history">
        <div className="history-label">Conversations</div>
        {conversations.length === 0 ? (
          <p className="empty-history">{searchQuery ? 'No matching conversations.' : 'No conversations yet.'}</p>
        ) : (
          conversations.map(c => (
            <div
              className={c._id === activeConversationId ? 'conversation-row active' : 'conversation-row'}
              key={c._id}
            >
              {renamingId === c._id ? (
                <form
                  className="rename-form"
                  onSubmit={e => {
                    e.preventDefault();
                    onSaveRename(c._id);
                  }}
                >
                  <input
                    aria-label="Rename conversation"
                    autoFocus
                    maxLength={80}
                    value={renameText}
                    onChange={e => onRenameTextChange(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Escape') onCancelRename();
                    }}
                    onBlur={() => onSaveRename(c._id)}
                  />
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    className="conversation-title"
                    title={c.title}
                    onClick={() => {
                      onSelectConversation(c._id);
                      onCloseDrawer();
                    }}
                  >
                    {c.title}
                  </button>
                  <div className="conversation-actions">
                    <button
                      type="button"
                      className="icon-button conversation-edit"
                      title="Rename conversation"
                      aria-label={`Rename ${c.title}`}
                      onClick={() => onStartRename(c)}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-button conversation-delete"
                      title="Delete conversation"
                      aria-label={confirmDeleteId === c._id ? 'Confirm delete' : `Delete ${c.title}`}
                      onClick={() => onDeleteConversation(c._id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </>
              )}
              {confirmDeleteId === c._id ? (
                <span className="confirm-inline" role="dialog" aria-label="Confirm delete conversation">
                  <button type="button" onClick={() => onDeleteConversation(c._id)}>
                    Confirm
                  </button>
                  <button type="button" onClick={onCancelDelete}>
                    Cancel
                  </button>
                </span>
              ) : null}
            </div>
          ))
        )}
      </div>
      <div className="rail-footer">
        <ThemeSegmented mode={themeMode} setMode={onSetTheme} />
        <button type="button" className="secondary-button wide" onClick={onSignOut}>
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
