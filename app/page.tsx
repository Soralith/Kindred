"use client";

import {
  ArrowLeft, ArrowUpRight, Check, CheckCheck, ChevronDown, CircleHelp, Heart, ImagePlus, Info,
  LockKeyhole, MessageCircle, MoreHorizontal, Moon, Plus, RotateCcw, Search, Send, Settings2,
  Smile, Sparkles, Sun, UserRound, X,
} from "lucide-react";
import { FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

type Character = {
  id: string;
  name: string;
  personality: string;
  backstory?: string;
  relationship: string;
  avatar_url: string | null;
  banner_url?: string | null;
  favorite: boolean;
  updated_at: string;
  conversation_id?: string;
  messages: ChatMessage[];
};

type UserProfile = {
  name: string;
  title: string;
  backstory: string;
  avatar_url: string | null;
};

type StoredAppState = {
  characters?: Character[];
  activeId?: string;
  profile?: Partial<UserProfile>;
  aiSettings?: Partial<AISettings>;
};

type AISettings = {
  theme: "light" | "dark" | "system";
  provider: "gemini" | "openrouter";
  geminiModel: string;
  openRouterModel: string;
  openRouterApiKey: string;
};

const DEFAULT_AI_SETTINGS: AISettings = {
  theme: "light",
  provider: "gemini",
  geminiModel: "gemini-2.5-flash",
  openRouterModel: "google/gemini-2.5-flash",
  openRouterApiKey: "",
};

const DEMO_CHARACTERS: Character[] = [
  {
    id: "mina", name: "Mina", personality: "Warm, thoughtful, quietly funny, and a great listener. Loves little details and asks gentle questions.", relationship: "Your best friend", avatar_url: null, favorite: true, updated_at: new Date().toISOString(),
    messages: [
      { id: "m1", role: "assistant", content: "Hey you 🌿 I saved you the window seat. How did your big meeting go?", created_at: new Date(Date.now() - 1000 * 60 * 18).toISOString() },
      { id: "m2", role: "user", content: "It actually went better than I expected!", created_at: new Date(Date.now() - 1000 * 60 * 16).toISOString() },
      { id: "m3", role: "assistant", content: "I knew you had it in you! Tell me everything — especially the part where you surprised yourself ✨", created_at: new Date(Date.now() - 1000 * 60 * 15).toISOString() },
    ],
  },
  {
    id: "theo", name: "Theo", personality: "Curious, playful, optimistic, and a little bit of a night owl. Always has a weird fact ready.", relationship: "Your adventure buddy", avatar_url: null, favorite: false, updated_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    messages: [{ id: "t1", role: "assistant", content: "Okay, important question: sunrise hike or late-night diner run? There's a correct answer.", created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString() }],
  },
  {
    id: "sol", name: "Sol", personality: "Grounded, poetic, and caring. Offers calm perspective and reminds you to take things one day at a time.", relationship: "Your calm in the storm", avatar_url: null, favorite: false, updated_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    messages: [{ id: "s1", role: "assistant", content: "A small reminder: you don't have to have it all figured out today. One kind thing at a time. ☀️", created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString() }],
  },
];

const SWATCHES = ["#e8c8bb", "#d7c9e8", "#c8dfd3", "#e9d9a7", "#c6d7e6", "#e8c7d2"];

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function formatListTime(iso?: string) {
  if (!iso) return "new";
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return formatTime(iso).replace(" ", "").toLowerCase();
  return new Intl.DateTimeFormat("en", { weekday: "short" }).format(date).toLowerCase();
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

function Avatar({ character, size = "medium", online = false }: { character: Pick<Character, "name" | "avatar_url" | "id">; size?: "small" | "medium" | "large"; online?: boolean }) {
  const color = SWATCHES[Math.abs(character.id.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0)) % SWATCHES.length];
  return (
    <span className={`avatar avatar-${size}`} style={{ backgroundColor: color }}>
      {character.avatar_url ? <img src={character.avatar_url} alt={`${character.name} profile`} /> : <span>{initials(character.name)}</span>}
      {online && <i className="online-dot" />}
    </span>
  );
}

function makeDemoReply(character: Character, message: string) {
  const lower = message.toLowerCase();
  if (/\b(hi|hey|hello|yo)\b/.test(lower)) return `Hey, it's so nice to hear from you 💛 What's on your mind?`;
  if (/\b(sad|anxious|stressed|overwhelmed|tired|hard|rough)\b/.test(lower)) return `I'm really glad you told me. You don't have to carry all of that by yourself — I'm right here with you. Want to tell me a little more about what's been weighing on you?`;
  if (lower.includes("thank")) return `Always. That's what ${character.relationship.toLowerCase()} are for, right? 😊`;
  return `That sounds like you, honestly — and I mean that in the best way. ${character.personality.split(".")[0]}. What feels like the next little step?`;
}

export default function Home() {
  const [characters, setCharacters] = useState<Character[]>(DEMO_CHARACTERS);
  const [activeId, setActiveId] = useState("mina");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"all" | "favorites">("all");
  const [draft, setDraft] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Character | null>(null);
  const [profile, setProfile] = useState<UserProfile>({ name: "", title: "", backstory: "", avatar_url: null });
  const [aiSettings, setAiSettings] = useState<AISettings>(DEFAULT_AI_SETTINGS);
  const [showDetails, setShowDetails] = useState(true);
  const [detailsPulse, setDetailsPulse] = useState(0);
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [isTyping, setIsTyping] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [systemDark, setSystemDark] = useState(false);
  const [toast, setToast] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const databaseSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const activeCharacter = characters.find((item) => item.id === activeId) ?? characters[0];

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const applySavedState = (saved: StoredAppState) => {
      if (Array.isArray(saved.characters)) setCharacters(saved.characters);
      if (saved.activeId) setActiveId(saved.activeId);
      if (saved.profile) setProfile({ name: "", title: "", backstory: "", avatar_url: null, ...saved.profile });
      if (saved.aiSettings) setAiSettings({ ...DEFAULT_AI_SETTINGS, ...saved.aiSettings });
    };

    void (async () => {
      let legacyState: string | null = null;
      try {
        legacyState = localStorage.getItem("kindred-demo-v1");
        const response = await fetch("/api/state", { cache: "no-store" });
        if (!response.ok) throw new Error("The local database could not be reached.");
        const data = await response.json() as { state?: StoredAppState | null };
        if (cancelled) return;
        if (data.state) {
          applySavedState(data.state);
          localStorage.removeItem("kindred-demo-v1");
        } else if (legacyState) {
          const saved = JSON.parse(legacyState) as StoredAppState;
          applySavedState(saved);
          const migration = await fetch("/api/state", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ state: saved }),
          });
          if (!migration.ok) throw new Error("Your existing data could not be moved to the local database.");
          localStorage.removeItem("kindred-demo-v1");
        }
      } catch (error) {
        if (legacyState) {
          try { applySavedState(JSON.parse(legacyState) as StoredAppState); }
          catch { /* Keep the starter conversations if the old browser data is invalid. */ }
        }
        notify(error instanceof Error ? error.message : "The local database could not be reached.");
      } finally {
        if (!cancelled) setStorageReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [notify]);

  useEffect(() => {
    if (!storageReady) return;
    const payload = JSON.stringify({ state: { characters, activeId, profile, aiSettings } });
    const timeout = window.setTimeout(() => {
      databaseSaveQueue.current = databaseSaveQueue.current
        .catch(() => undefined)
        .then(async () => {
          const response = await fetch("/api/state", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: payload,
          });
          if (!response.ok) throw new Error("Could not save to the local database.");
        })
        .catch((error: unknown) => notify(error instanceof Error ? error.message : "Could not save to the local database."));
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [storageReady, characters, activeId, profile, aiSettings, notify]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeCharacter?.messages.length, isTyping]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = (event: MediaQueryListEvent | MediaQueryList) => setSystemDark(event.matches);
    update(media);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const visibleCharacters = characters
    .filter((character) => tab === "all" || character.favorite)
    .filter((character) => `${character.name} ${character.relationship}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => new Date(b.messages.at(-1)?.created_at ?? b.updated_at).getTime() - new Date(a.messages.at(-1)?.created_at ?? a.updated_at).getTime());

  async function saveCharacter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const personality = String(form.get("personality") ?? "").trim();
    const backstory = String(form.get("backstory") ?? "").trim();
    const relationship = String(form.get("relationship") ?? "").trim();
    const file = form.get("avatar") as File | null;
    const bannerFile = form.get("banner") as File | null;
    const bannerRemoved = form.get("banner_removed") === "true";
    if (!name || !personality || !relationship) return;
    let avatarUrl = editing?.avatar_url ?? null;
    if (file?.size) {
      if (file.size > 3 * 1024 * 1024) { notify("Choose an image under 3 MB."); return; }
      avatarUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsDataURL(file);
      });
    }
    let bannerUrl = bannerRemoved ? null : editing?.banner_url ?? null;
    if (bannerFile?.size) {
      if (bannerFile.size > 3 * 1024 * 1024) { notify("Choose a banner image under 3 MB."); return; }
      bannerUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsDataURL(bannerFile);
      });
    }
    const next: Character = {
      id: editing?.id ?? crypto.randomUUID(), name, personality, backstory, relationship, avatar_url: avatarUrl, banner_url: bannerUrl,
      favorite: editing?.favorite ?? false, updated_at: new Date().toISOString(),
      messages: editing?.messages ?? [], conversation_id: editing?.conversation_id,
    };
    setCharacters((current) => editing ? current.map((item) => item.id === editing.id ? next : item) : [next, ...current]);
    setActiveId(next.id); setMobileView("chat"); setModalOpen(false); setEditing(null);
    notify(editing ? `${name}’s profile updated` : `${name} is here for you`);
  }

  async function saveUserProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("display_name") ?? "").trim();
    const title = String(form.get("title") ?? "").trim();
    const backstory = String(form.get("backstory") ?? "").trim();
    const file = form.get("profile_avatar") as File | null;
    if (!name) { notify("Add a name to your profile."); return; }
    let avatarUrl = profile.avatar_url;
    if (file?.size) {
      if (file.size > 3 * 1024 * 1024) { notify("Choose an image under 3 MB."); return; }
      avatarUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsDataURL(file);
      });
    }
    const nextProfile = { name, title, backstory, avatar_url: avatarUrl };
    setProfile(nextProfile);
    setProfileModalOpen(false);
    notify("Your profile is looking good");
  }

  async function toggleFavorite(character: Character) {
    const favorite = !character.favorite;
    setCharacters((items) => items.map((item) => item.id === character.id ? { ...item, favorite } : item));
  }

  async function deleteCharacter(character: Character) {
    if (!window.confirm(`Remove ${character.name} and their conversation?`)) return;
    const remaining = characters.filter((item) => item.id !== character.id);
    setCharacters(remaining); setActiveId(remaining[0]?.id ?? ""); setMenuOpen(false);
    notify(`${character.name} was removed`);
  }

  function clearChat(character: Character) {
    if (character.messages.length === 0) { notify(`${character.name}’s chat is already clear`); setMenuOpen(false); return; }
    if (!window.confirm(`Clear your conversation with ${character.name}? This cannot be undone.`)) return;
    setCharacters((items) => items.map((item) => item.id === character.id ? { ...item, messages: [], updated_at: new Date().toISOString() } : item));
    setMenuOpen(false);
    notify(`A fresh start with ${character.name}`);
  }

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const content = draft.trim();
    if (!content || !activeCharacter || isTyping) return;
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content, created_at: new Date().toISOString() };
    setDraft(""); setIsTyping(true);
    setCharacters((items) => items.map((item) => item.id === activeCharacter.id ? { ...item, messages: [...item.messages, userMessage], updated_at: userMessage.created_at } : item));
    const chatSettings = aiSettings.provider === "openrouter"
      ? { provider: aiSettings.provider, openRouterModel: aiSettings.openRouterModel, openRouterApiKey: aiSettings.openRouterApiKey }
      : { provider: aiSettings.provider, geminiModel: aiSettings.geminiModel };
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ character: { name: activeCharacter.name, personality: activeCharacter.personality, backstory: activeCharacter.backstory, relationship: activeCharacter.relationship }, userProfile: { name: profile.name, title: profile.title, backstory: profile.backstory }, settings: chatSettings, messages: [...activeCharacter.messages, userMessage].slice(-20).map(({ role, content: text }) => ({ role, content: text })) }),
      });
      if (!response.ok) throw new Error((await response.json()).error ?? "The reply could not be generated.");
      const { reply } = await response.json();
      const answer: ChatMessage = { id: crypto.randomUUID(), role: "assistant", content: reply || makeDemoReply(activeCharacter, content), created_at: new Date().toISOString() };
      setCharacters((items) => items.map((item) => item.id === activeCharacter.id ? { ...item, messages: [...item.messages, answer], updated_at: answer.created_at } : item));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      notify(message);
    } finally { setIsTyping(false); }
  }

  function selectCharacter(character: Character) {
    setActiveId(character.id); setMobileView("chat"); setMenuOpen(false);
  }

  function handleComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); }
  }

  if (!storageReady) return <main className="auth-loading"><span className="brand-mark"><Heart size={19} fill="currentColor" /></span><span>Getting your space ready…</span></main>;

  const detailsOpen = showDetails && Boolean(activeCharacter);

  return (
    <main className={`app-shell ${detailsOpen ? "has-details" : ""} theme-${aiSettings.theme === "system" ? (systemDark ? "dark" : "light") : aiSettings.theme}`}>
      <aside className={`sidebar ${mobileView === "chat" ? "sidebar-hidden-mobile" : ""}`}>
        <div className="side-top"><Brand /><button className="icon-button settings-button" title="Settings" aria-label="Open settings" onClick={() => setSettingsModalOpen(true)}><Settings2 size={18} /></button></div>
        <div className="welcome-block"><span className="eyebrow">YOUR PEOPLE</span><h1>A little closer,<br /><em>anytime.</em></h1><p>Good conversations make a day.</p></div>
        <button className="button-primary new-character" onClick={() => { setEditing(null); setModalOpen(true); }}><Plus size={17} strokeWidth={2.5} /> Create a character</button>
        <div className="contact-heading"><span>CHATS <span className="count-pill">{characters.length}</span></span></div>
        <div className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find someone..." aria-label="Search characters" />{query && <button className="clear-search" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</div>
        <div className="filter-tabs"><button className={tab === "all" ? "active" : ""} onClick={() => setTab("all")}>All chats</button><button className={tab === "favorites" ? "active" : ""} onClick={() => setTab("favorites")}><Heart size={13} /> Favorites</button></div>
        <div className="character-list" role="list">
          {visibleCharacters.map((character) => {
            const lastMessage = character.messages.at(-1);
            return <button key={character.id} className={`character-row ${activeId === character.id ? "selected" : ""}`} onClick={() => selectCharacter(character)} role="listitem">
              <Avatar character={character} size="medium" online={activeId === character.id} />
              <span className="row-copy"><span className="row-title">{character.name}{character.favorite && <Heart size={11} className="favorite-mini" fill="currentColor" />}</span><span className="row-message">{lastMessage?.content ?? character.relationship}</span></span>
              <span className="row-meta">{formatListTime(lastMessage?.created_at ?? character.updated_at)}</span>
            </button>;
          })}
          {visibleCharacters.length === 0 && <div className="empty-list"><span className="empty-icon"><MessageCircle size={19} /></span><p>{characters.length ? "No one by that name yet." : "Your story starts here."}</p><button onClick={() => setModalOpen(true)}>Create your first character <ArrowUpRight size={14} /></button></div>}
        </div>
        <div className="side-footer">
          <button className="profile-row" onClick={() => setProfileModalOpen(true)} aria-label="Edit your personal profile">
            <Avatar character={{ id: "your-profile", name: profile.name || "You", avatar_url: profile.avatar_url }} size="medium" />
            <span className="account-copy">
              <strong>{profile.name || "Your profile"}</strong>
              <small>{profile.title || "Add a title"}</small>
            </span>
          </button>
        </div>
      </aside>

      <section className={`chat-panel ${mobileView === "list" ? "chat-hidden-mobile" : ""}`}>
        {activeCharacter ? <>
          <header className="chat-header">
            <button className="icon-button back-button" title="Back to chats" onClick={() => setMobileView("list")}><ArrowLeft size={19} /></button>
            <Avatar character={activeCharacter} size="small" online />
            <div className="header-person"><strong>{activeCharacter.name}</strong><span><i className="header-online-dot" /> here for you</span></div>
            <div className="header-spacer" />
            <span className="connection-chip"><Sparkles size={13} /> {activeCharacter.relationship}</span>
            <button
              key={detailsPulse}
              className={`icon-button header-action boing ${detailsOpen ? "active" : ""}`}
              title="Conversation details"
              onClick={() => {
                setShowDetails((value) => !value);
                setDetailsPulse((n) => n + 1);
              }}
            ><Info size={18} /></button>
            <div className="menu-wrap"><button className="icon-button header-action" title="More options" onClick={() => setMenuOpen((value) => !value)}><MoreHorizontal size={20} /></button>
              {menuOpen && <div className="popup-menu"><button onClick={() => { setEditing(activeCharacter); setModalOpen(true); setMenuOpen(false); }}><UserRound size={15} /> Edit character</button><button onClick={() => void toggleFavorite(activeCharacter)}><Heart size={15} /> {activeCharacter.favorite ? "Remove favorite" : "Add to favorites"}</button><button onClick={() => clearChat(activeCharacter)}><RotateCcw size={15} /> Clear chat &amp; start over</button><button className="danger-option" onClick={() => void deleteCharacter(activeCharacter)}><X size={15} /> Remove character</button></div>}
            </div>
          </header>
          <div className="chat-background">
            <div className="chat-intro"><div className="intro-rule" /><span>THIS IS YOUR SPACE WITH {activeCharacter.name.toUpperCase()}</span><div className="intro-rule" /></div>
            <div className="date-divider"><span>Today</span></div>
            <div className="messages-area">
              {activeCharacter.messages.map((message, index) => <div key={message.id} className={`message-line ${message.role === "user" ? "from-user" : "from-character"}`}>
                {message.role === "assistant" && index > 0 && activeCharacter.messages[index - 1]?.role !== "assistant" && <Avatar character={activeCharacter} size="small" />}
                {message.role === "assistant" && index === 0 && <Avatar character={activeCharacter} size="small" />}
                <div className={`message-stack ${message.role === "user" ? "user-stack" : ""}`}><div className={`message-bubble ${message.role === "user" ? "user-bubble" : "character-bubble"}`}>{message.content}</div><span className="message-time">{formatTime(message.created_at)} {message.role === "user" && <CheckCheck size={13} />}</span></div>
              </div>)}
              {isTyping && <div className="message-line from-character"><Avatar character={activeCharacter} size="small" /><div className="typing-bubble"><i /><i /><i /></div></div>}
              {activeCharacter.messages.length === 0 && !isTyping && <div className="first-message"><span className="first-sparkle"><Sparkles size={18} /></span><strong>A new connection begins here.</strong><span>Say hi to {activeCharacter.name} whenever you’re ready.</span></div>}
              <div ref={messagesEndRef} />
            </div>
            <div className="conversation-footnote"><LockKeyhole size={12} /> A private conversation, just between you two</div>
          </div>
          <div className="composer-wrap">
            {activeCharacter.messages.length < 4 && <div className="suggestion-row"><span className="suggestion-label">TRY SAYING</span>{["How's your day?", "I need a little pep talk", "Tell me something fun"].map((suggestion) => <button key={suggestion} onClick={() => setDraft(suggestion)}>{suggestion}<ArrowUpRight size={12} /></button>)}</div>}
            <form className="composer" onSubmit={sendMessage}>
              <button type="button" className="composer-tool" title="Add an image" onClick={() => fileInputRef.current?.click()}><ImagePlus size={19} /></button>
              <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={() => notify("Image sharing is coming soon.")} />
              <textarea aria-label={`Message ${activeCharacter.name}`} placeholder={`Write a little note to ${activeCharacter.name}...`} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleComposerKey} rows={1} />
              <button type="button" className="composer-tool emoji-button" title="Add a smile" onClick={() => setDraft((value) => `${value}${value ? " " : ""}☺`)}><Smile size={19} /></button>
              <button className="send-button" disabled={!draft.trim() || isTyping} aria-label="Send message"><Send size={17} fill="currentColor" /></button>
            </form>
            <div className="composer-hint">Press <kbd>↵</kbd> to send <span>·</span> <kbd>shift + ↵</kbd> for a new line</div>
          </div>
        </> : <div className="no-chat"><div className="no-chat-art"><MessageCircle size={35} /></div><span className="eyebrow">GOOD THINGS START WITH HELLO</span><h2>Someone’s here<br />when you’re ready.</h2><p>Choose a conversation or make a new friend to get started.</p><button className="button-primary" onClick={() => { setEditing(null); setModalOpen(true); }}><Plus size={17} /> Create a character</button></div>}
      </section>

      <aside className={`details-panel ${detailsOpen ? "" : "details-closed"}`} aria-hidden={!detailsOpen}>
        {activeCharacter && <>
          <div className="details-heading"><span>YOUR CONNECTION</span><button className="icon-button tiny-icon details-close" title="Close details" onClick={() => setShowDetails(false)}><X size={17} /></button></div>
          <div className="profile-card"><div className="profile-hero"><div className={`profile-cover ${activeCharacter.banner_url ? "has-banner" : ""}`} style={activeCharacter.banner_url ? { backgroundImage: `url("${activeCharacter.banner_url}")` } : undefined}>{!activeCharacter.banner_url && <><span className="cover-sparkle sparkle-a">✳</span><span className="cover-sparkle sparkle-b">✦</span><span className="cover-flower">✿</span></>}</div><Avatar character={activeCharacter} size="large" /><button className={`profile-heart ${activeCharacter.favorite ? "is-favorite" : ""}`} aria-label={activeCharacter.favorite ? "Remove from favorites" : "Add to favorites"} onClick={() => void toggleFavorite(activeCharacter)}><Heart size={17} fill={activeCharacter.favorite ? "currentColor" : "none"} /></button></div><div className="profile-name">{activeCharacter.name}</div><div className="profile-relationship"><span className="relationship-dot" />{activeCharacter.relationship}</div><p className="profile-bio">A familiar face who’s always glad to hear from you.</p><button className="edit-profile" onClick={() => { setEditing(activeCharacter); setModalOpen(true); }}><UserRound size={14} /> Edit their story</button></div>
          <div className="details-section"><div className="section-heading">A LITTLE ABOUT THEM <button className="icon-button tiny-icon" title="Edit character details" onClick={() => { setEditing(activeCharacter); setModalOpen(true); }}><ArrowUpRight size={14} /></button></div><p className="personality-copy">{activeCharacter.personality}</p></div>
          <div className="details-section conversation-details"><div className="section-heading">YOUR CONVERSATION</div><div className="detail-item"><span className="detail-icon"><MessageCircle size={15} /></span><span><strong>{activeCharacter.messages.length} messages</strong><small>shared between you</small></span></div><div className="detail-item"></div></div>
          <div className="details-bottom"><button className="help-link" onClick={() => notify("Kindred is a cozy place to chat with AI characters you create.")}><CircleHelp size={14} /> What is Kindred? <ArrowUpRight size={13} /></button></div>
        </>}
      </aside>

      {modalOpen && <CharacterModal character={editing} onClose={() => { setModalOpen(false); setEditing(null); }} onSave={saveCharacter} />}
      {profileModalOpen && <ProfileModal profile={profile} onClose={() => setProfileModalOpen(false)} onSave={saveUserProfile} />}
      {settingsModalOpen && <SettingsModal settings={aiSettings} onClose={() => setSettingsModalOpen(false)} onSave={(nextSettings) => { setAiSettings(nextSettings); setSettingsModalOpen(false); notify("Settings saved"); }} />}
      {toast && <div className="toast-message"><span><Check size={14} /></span>{toast}</div>}
    </main>
  );
}

function Brand() {
  return <a className="brand" href="#home" aria-label="Kindred home"><span className="brand-mark"><Heart size={18} fill="currentColor" strokeWidth={1.8} /></span><span>kindred<span className="brand-period">.</span></span></a>;
}

function CharacterCount({ value, max }: { value: string; max: number }) {
  return <span className="field-character-count">{value.length.toLocaleString()} / {max.toLocaleString()}</span>;
}

function CharacterModal({ character, onClose, onSave }: { character: Character | null; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void }) {
  const [preview, setPreview] = useState<string | null>(character?.avatar_url ?? null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(character?.banner_url ?? null);
  const [bannerRemoved, setBannerRemoved] = useState(false);
  const [name, setName] = useState(character?.name ?? "");
  const [relationship, setRelationship] = useState(character?.relationship ?? "");
  const [personality, setPersonality] = useState(character?.personality ?? "");
  const [backstory, setBackstory] = useState(character?.backstory ?? "");
  const [fileName, setFileName] = useState("");
  const [bannerFileName, setBannerFileName] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);
  function previewFile(file?: File) {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { setFileName("Images need to be under 3 MB"); return; }
    setFileName(file.name);
    const reader = new FileReader(); reader.onload = () => setPreview(String(reader.result)); reader.readAsDataURL(file);
  }
  function previewBanner(file?: File) {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { setBannerFileName("Images need to be under 3 MB"); return; }
    setBannerFileName(file.name);
    setBannerRemoved(false);
    const reader = new FileReader(); reader.onload = () => setBannerPreview(String(reader.result)); reader.readAsDataURL(file);
  }
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="character-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-topline"><div className="modal-icon"><Sparkles size={18} /></div><button className="icon-button modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button></div>
      <div className="eyebrow">MAKE THIS CONNECTION YOURS</div><h2 id="modal-title">{character ? "Edit their story." : "Someone new."}</h2><p className="modal-lede">Give this connection a name, a nature, and a place in your world.</p>
      <form onSubmit={onSave} className="character-form">
        <div className="form-avatar-row"><button type="button" className="avatar-upload" onClick={() => imageInput.current?.click()}>{preview ? <img src={preview} alt="Character preview" /> : <span className="upload-placeholder"><ImagePlus size={19} /></span>}<span className="upload-plus"><Plus size={13} /></span></button><input ref={imageInput} type="file" name="avatar" accept="image/*" hidden onChange={(event) => previewFile(event.target.files?.[0])} /><div><strong>Give them a face</strong><span>{fileName || "JPG or PNG · up to 3 MB"}</span></div><button type="button" className="upload-text" onClick={() => imageInput.current?.click()}>{preview ? "Change" : "Upload"}</button></div>
        <div className="banner-upload-row"><div className="banner-preview" style={bannerPreview ? { backgroundImage: `url("${bannerPreview}")` } : undefined}>{!bannerPreview && <><span className="cover-sparkle sparkle-a">✳</span><span className="cover-sparkle sparkle-b">✦</span><span className="cover-flower">✿</span></>}<button type="button" className="banner-change" onClick={() => bannerInput.current?.click()}><ImagePlus size={13} /> {bannerPreview ? "Change banner" : "Add banner"}</button></div><input ref={bannerInput} type="file" name="banner" accept="image/*" hidden onChange={(event) => previewBanner(event.target.files?.[0])} /><input type="hidden" name="banner_removed" value={String(bannerRemoved)} /><div className="banner-upload-copy"><div><strong>Character banner</strong><span>{bannerFileName || "16:9 image · JPG or PNG · up to 3 MB"}</span></div>{bannerPreview && <button type="button" className="upload-text" onClick={() => { setBannerPreview(null); setBannerFileName(""); setBannerRemoved(true); if (bannerInput.current) bannerInput.current.value = ""; }}>Remove</button>}</div></div>
        <label className="form-label">Their name <span>What should you call them?</span><input type="text" name="name" maxLength={40} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Mina" required autoFocus /><CharacterCount value={name} max={40} /></label>
        <label className="form-label">Who are they to you? <span>The connection you share</span><input type="text" name="relationship" maxLength={80} value={relationship} onChange={(event) => setRelationship(event.target.value)} placeholder="e.g. Your best friend" required /><CharacterCount value={relationship} max={80} /></label>
        <label className="form-label">A little about their personality <span>What makes them, them?</span><textarea name="personality" maxLength={600} value={personality} onChange={(event) => setPersonality(event.target.value)} placeholder="Warm, curious, and always knows how to make you laugh..." rows={3} required /><CharacterCount value={personality} max={600} /></label>
        <label className="form-label">Character backstory <span>Optional · history, important memories, and life details</span><textarea name="backstory" maxLength={10000} value={backstory} onChange={(event) => setBackstory(event.target.value)} placeholder="They grew up near the coast and still find comfort in the sound of the ocean..." rows={3} /><CharacterCount value={backstory} max={10000} /></label>
        <div className="form-privacy"><LockKeyhole size={14} /> You can change their story anytime.</div>
        <div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Maybe later</button><button type="submit" className="button-primary">{character ? "Save changes" : "Create connection"}<ArrowUpRight size={16} /></button></div>
      </form>
    </section>
  </div>;
}

function ProfileModal({ profile, onClose, onSave }: { profile: UserProfile; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void }) {
  const [preview, setPreview] = useState<string | null>(profile.avatar_url);
  const [name, setName] = useState(profile.name ?? "");
  const [title, setTitle] = useState(profile.title ?? "");
  const [backstory, setBackstory] = useState(profile.backstory ?? "");
  const [fileName, setFileName] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  function previewFile(file?: File) {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { setFileName("Images need to be under 3 MB"); return; }
    setFileName(file.name);
    const reader = new FileReader(); reader.onload = () => setPreview(String(reader.result)); reader.readAsDataURL(file);
  }
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="character-modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
      <div className="modal-topline"><div className="modal-icon"><UserRound size={18} /></div><button className="icon-button modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button></div>
      <div className="eyebrow">A LITTLE ABOUT YOU</div><h2 id="profile-modal-title">Your story.</h2><p className="modal-lede">Help your characters know who they’re talking with. Share only what feels right.</p>
      <form onSubmit={onSave} className="character-form">
        <div className="form-avatar-row"><button type="button" className="avatar-upload" onClick={() => imageInput.current?.click()}>{preview ? <img src={preview} alt="Your profile preview" /> : <span className="upload-placeholder"><ImagePlus size={19} /></span>}<span className="upload-plus"><Plus size={13} /></span></button><input ref={imageInput} type="file" name="profile_avatar" accept="image/*" hidden onChange={(event) => previewFile(event.target.files?.[0])} /><div><strong>Your profile photo</strong><span>{fileName || "JPG or PNG · up to 3 MB"}</span></div><button type="button" className="upload-text" onClick={() => imageInput.current?.click()}>{preview ? "Change" : "Upload"}</button></div>
        <label className="form-label">Your name <span>Your name or a nickname</span><input type="text" name="display_name" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Alex" required autoFocus /><CharacterCount value={name} max={60} /></label>
        <label className="form-label">Your title <span>Optional · how you describe yourself</span><input type="text" name="title" maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Artist, book lover, night owl" /><CharacterCount value={title} max={80} /></label>
        <label className="form-label">Your backstory <span>A few details you’d like your characters to know</span><textarea name="backstory" maxLength={10000} value={backstory} onChange={(event) => setBackstory(event.target.value)} placeholder="What do you enjoy? What matters to you? Anything you’d like a good friend to know..." rows={4} /><CharacterCount value={backstory} max={10000} /></label>
        <div className="form-privacy"><LockKeyhole size={14} /> Your profile is used to personalize character replies.</div>
        <div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">Save my profile<ArrowUpRight size={16} /></button></div>
      </form>
    </section>
  </div>;
}

type OpenRouterModel = { id: string; name: string };

function SettingsModal({ settings, onClose, onSave }: { settings: AISettings; onClose: () => void; onSave: (settings: AISettings) => void }) {
  const [draft, setDraft] = useState(settings);
  const [models, setModels] = useState<OpenRouterModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState("");
  const [modelSearch, setModelSearch] = useState(settings.openRouterModel);
  const filteredModels = models.filter((model) => `${model.name} ${model.id}`.toLowerCase().includes(modelSearch.toLowerCase())).slice(0, 80);

  async function loadModels() {
    setModelsLoading(true); setModelsError("");
    try {
      const response = await fetch("/api/models");
      if (!response.ok) throw new Error("Model list is unavailable right now.");
      const data = await response.json() as { models?: OpenRouterModel[] };
      setModels(data.models ?? []);
      if (!data.models?.length) setModelsError("No models were returned. You can still enter a model ID below.");
    } catch (error) {
      setModelsError(error instanceof Error ? error.message : "Could not load models.");
    } finally { setModelsLoading(false); }
  }

  function updateDraft<K extends keyof AISettings>(key: K, value: AISettings[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({ ...draft, openRouterModel: draft.openRouterModel.trim() || DEFAULT_AI_SETTINGS.openRouterModel });
  }

  return <div className="modal-backdrop settings-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="character-modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="modal-topline"><div className="modal-icon"><Settings2 size={18} /></div><button className="icon-button modal-close" onClick={onClose} aria-label="Close settings"><X size={19} /></button></div>
      <div className="eyebrow">MAKE KINDRED YOURS</div><h2 id="settings-title">Settings.</h2><p className="modal-lede">Choose how Kindred looks and which AI you’d like to chat with.</p>
      <form className="settings-form" onSubmit={save}>
        <section className="settings-section">
          <div className="settings-section-title"><span>APPEARANCE</span><small>Only changes this browser</small></div>
          <div className="theme-options" role="group" aria-label="Choose appearance">
            <button type="button" className={draft.theme === "light" ? "chosen" : ""} onClick={() => updateDraft("theme", "light")}><Sun size={16} /> Light</button>
            <button type="button" className={draft.theme === "dark" ? "chosen" : ""} onClick={() => updateDraft("theme", "dark")}><Moon size={16} /> Dark</button>
            <button type="button" className={draft.theme === "system" ? "chosen" : ""} onClick={() => updateDraft("theme", "system")}><Settings2 size={15} /> System</button>
          </div>
        </section>

        <section className="settings-section ai-settings-section">
          <div className="settings-section-title"><span>AI MODEL</span><small>Your chats stay in this browser</small></div>
          <div className="provider-options" role="group" aria-label="Choose AI provider">
            <button type="button" className={draft.provider === "gemini" ? "chosen" : ""} onClick={() => updateDraft("provider", "gemini")}><span className="provider-icon gemini-icon"><Sparkles size={16} /></span><span><strong>Google Gemini</strong><small>Server-configured key</small></span></button>
            <button type="button" className={draft.provider === "openrouter" ? "chosen" : ""} onClick={() => updateDraft("provider", "openrouter")}><span className="provider-icon router-icon"><ArrowUpRight size={16} /></span><span><strong>OpenRouter</strong><small>Use your own API key</small></span></button>
          </div>

          {draft.provider === "gemini" ? <div className="provider-settings">
            <label className="form-label">Gemini model <span>Uses the GEMINI_API_KEY configured on the app server</span>
              <select value={draft.geminiModel} onChange={(event) => updateDraft("geminiModel", event.target.value)}>
                <option value="gemini-2.5-flash">Gemini 2.5 Flash · Fast</option>
                <option value="gemini-2.5-pro">Gemini 2.5 Pro · Advanced</option>
              </select>
            </label>
            <p className="settings-help"><LockKeyhole size={13} /> Your Gemini key stays on the server. Without one, Kindred uses demo replies.</p>
          </div> : <div className="provider-settings">
            <label className="form-label">OpenRouter API key <span>Saved locally in this browser</span>
              <input type="password" autoComplete="off" value={draft.openRouterApiKey} onChange={(event) => updateDraft("openRouterApiKey", event.target.value)} placeholder="sk-or-v1-…" />
            </label>
            <div className="model-field-heading"><span className="model-list-label">OPENROUTER MODELS</span><button type="button" className="load-models-button" onClick={() => void loadModels()} disabled={modelsLoading}>{modelsLoading ? "Loading…" : models.length ? "Refresh list" : "Browse models"}</button></div>
            {models.length > 0 && <label className="form-label">Search models <span>Filter suggestions by name or provider</span><input type="search" value={modelSearch} onChange={(event) => setModelSearch(event.target.value)} placeholder="e.g. Claude, Gemini, GPT…" /></label>}
            <label className="form-label" htmlFor="openrouter-model">Model ID <span>Choose a suggestion or enter a model ID manually</span></label>
            <input id="openrouter-model" className="model-input" list="openrouter-model-options" value={draft.openRouterModel} onChange={(event) => { updateDraft("openRouterModel", event.target.value); setModelSearch(event.target.value); }} placeholder="provider/model-name" />
            <datalist id="openrouter-model-options">{filteredModels.map((model) => <option key={model.id} value={model.id} label={model.name} />)}</datalist>
            {modelsError && <p className="model-error">{modelsError}</p>}
            <p className="settings-help"><LockKeyhole size={13} /> The key is sent to this app’s server for each reply and isn’t saved there. OpenRouter processes your chats.</p>
          </div>}
        </section>
        <div className="modal-actions settings-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button-primary">Save settings<Check size={15} /></button></div>
      </form>
    </section>
  </div>;
}
