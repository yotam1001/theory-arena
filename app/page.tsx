"use client";

import dynamic from "next/dynamic";
import {
  BookOpen,
  Bot,
  Braces,
  CheckCircle2,
  Crown,
  Download,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Library,
  Lock,
  LogIn,
  Menu,
  Play,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  Zap,
  Users
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  BotLanguage,
  BotProfile,
  DuelResult,
  RunnerOptions,
  TournamentResult,
  UltimatumConfig,
  combineScores,
  createDemoBots,
  csharpTemplate,
  defaultRunnerOptions,
  defaultUltimatumConfig,
  gameCatalog,
  makeBotId,
  pythonTemplate,
  runMirrorDuel,
  runRoundRobinTournament,
  trainingBotSource
} from "@/lib/game-engine";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => <div className="editor-loading">Loading editor...</div>
});

type ArenaUser = {
  name: string;
  uid: string;
  isAdmin: boolean;
};

type MatchMessage = {
  tone: "good" | "warn" | "bad";
  text: string;
};

type BattlePhase = "idle" | "arming" | "running" | "complete";

type BattleTimelineRow = {
  globalRound: number;
  leg: number;
  round: number;
  offer: number;
  accepted: boolean;
  responderBotId: string;
  responderBotName: string;
  proposerBotId: string;
  proposerBotName: string;
  scores: Record<string, number>;
};

type PageId = "arena" | "studio" | "marketplace" | "battle" | "tournament" | "api";

const userStorageKey = "theory-arena:user";
const botStorageKey = "theory-arena:bots";

const starterSource = `class Bot {
  propose(ctx) {
    const lastOffer = ctx.history.at(-1)?.offer ?? 40;
    const pressure = ctx.table.acceptanceRate < 0.5 ? 8 : -4;
    return clampOffer(lastOffer + pressure + randomInt(-3, 3));
  }

  respond(ctx) {
    const finalRounds = ctx.totalRounds - ctx.currentRound < 3;
    const threshold = finalRounds ? 45 : 32;
    return ctx.offer >= threshold;
  }
}`;

const languageTemplates: Record<BotLanguage, string> = {
  typescript: starterSource,
  python: pythonTemplate,
  csharp: csharpTemplate
};

const pages: { id: PageId; label: string; icon: React.ReactNode }[] = [
  { id: "arena", label: "Arena", icon: <Sparkles size={17} /> },
  { id: "studio", label: "Studio", icon: <Bot size={17} /> },
  { id: "marketplace", label: "Marketplace", icon: <Upload size={17} /> },
  { id: "battle", label: "Battle Host", icon: <Swords size={17} /> },
  { id: "tournament", label: "Tournament", icon: <Trophy size={17} /> },
  { id: "api", label: "API", icon: <Braces size={17} /> }
];

export default function Home() {
  const [page, setPage] = useState<PageId>("arena");
  const [user, setUser] = useState<ArenaUser | null>(null);
  const [loginName, setLoginName] = useState("");
  const [bots, setBots] = useState<BotProfile[]>([]);
  const [botName, setBotName] = useState("My First Bot");
  const [language, setLanguage] = useState<BotLanguage>("typescript");
  const [source, setSource] = useState(starterSource);
  const [publicSource, setPublicSource] = useState(false);
  const [selectedBotId, setSelectedBotId] = useState("");
  const [responderId, setResponderId] = useState("");
  const [proposerId, setProposerId] = useState("");
  const [config, setConfig] = useState<UltimatumConfig>(defaultUltimatumConfig);
  const [options, setOptions] = useState<RunnerOptions>(defaultRunnerOptions);
  const [duelResult, setDuelResult] = useState<DuelResult | null>(null);
  const [battleMatches, setBattleMatches] = useState<DuelResult[]>([]);
  const [mirrorTotals, setMirrorTotals] = useState<ReturnType<typeof combineScores>>([]);
  const [tournament, setTournament] = useState<TournamentResult | null>(null);
  const [message, setMessage] = useState<MatchMessage | null>(null);
  const [marketSearch, setMarketSearch] = useState("");
  const [marketLanguage, setMarketLanguage] = useState<"all" | BotLanguage>("all");
  const [marketSort, setMarketSort] = useState<"rank" | "newest" | "name">("rank");
  const [navOpen, setNavOpen] = useState(false);
  const [battlePhase, setBattlePhase] = useState<BattlePhase>("idle");
  const [battleTick, setBattleTick] = useState(0);
  const [showResultModal, setShowResultModal] = useState(false);

  const demoBots = useMemo(() => createDemoBots(), []);
  const trainingBot = demoBots[0];
  const runnableBots = useMemo(() => [...demoBots, ...bots], [bots, demoBots]);
  const selectedBot = runnableBots.find((item) => item.id === selectedBotId);
  const canRunLive = language === "typescript";
  const visiblePublicBots = bots.filter((item) => item.publicSource).length;
  const marketplaceBots = useMemo(() => {
    const scoreMap = new Map(mirrorTotals.map((item) => [item.botId, item.totalScore]));
    return runnableBots
      .filter((item) => item.publicSource)
      .filter((item) => item.name.toLowerCase().includes(marketSearch.toLowerCase()))
      .filter((item) => marketLanguage === "all" || item.language === marketLanguage)
      .sort((a, b) => {
        if (marketSort === "newest") return new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
        if (marketSort === "name") return a.name.localeCompare(b.name);
        return (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0);
      });
  }, [marketLanguage, marketSearch, marketSort, mirrorTotals, runnableBots]);
  const battleTimeline = useMemo(() => buildBattleTimeline(battleMatches), [battleMatches]);

  useEffect(() => {
    const storedUser = localStorage.getItem(userStorageKey);
    const storedBots = localStorage.getItem(botStorageKey);

    if (storedUser) setUser(JSON.parse(storedUser));
    if (storedBots) setBots(JSON.parse(storedBots));
  }, []);

  useEffect(() => {
    if (runnableBots.length && !responderId) setResponderId(runnableBots[0].id);
    if (runnableBots.length && !proposerId) setProposerId(runnableBots[0].id);
  }, [proposerId, responderId, runnableBots]);

  function handleLogin() {
    const trimmed = loginName.trim() || "Player";
    const nextUser: ArenaUser = {
      name: trimmed,
      uid: `u-${crypto.randomUUID().slice(0, 10)}`,
      isAdmin: false
    };

    setUser(nextUser);
    localStorage.setItem(userStorageKey, JSON.stringify(nextUser));
  }

  function toggleAdmin() {
    if (!user) return;
    const nextUser = { ...user, isAdmin: !user.isAdmin };
    setUser(nextUser);
    localStorage.setItem(userStorageKey, JSON.stringify(nextUser));
  }

  function saveBot() {
    if (!user) {
      setMessage({ tone: "warn", text: "Create a browser identity first." });
      setPage("arena");
      return;
    }

    const nextBot: BotProfile = {
      id: selectedBot && selectedBot.id !== "training-bot" ? selectedBot.id : makeBotId(botName),
      name: botName.trim() || "Untitled Bot",
      owner: `${user.name} (${user.uid})`,
      language,
      source,
      publicSource,
      savedAt: new Date().toISOString()
    };

    const nextBots = [nextBot, ...bots.filter((item) => item.id !== nextBot.id)];
    setBots(nextBots);
    setSelectedBotId(nextBot.id);
    setResponderId(nextBot.id);
    setProposerId(trainingBot.id);
    localStorage.setItem(botStorageKey, JSON.stringify(nextBots));
    setMessage({ tone: "good", text: `${nextBot.name} saved.` });
  }

  function loadBot(botId: string) {
    const bot = runnableBots.find((item) => item.id === botId);
    if (!bot) return;
    setSelectedBotId(bot.id);
    setBotName(bot.name);
    setLanguage(bot.language);
    setSource(bot.source);
    setPublicSource(bot.publicSource);
    setPage("studio");
  }

  function changeLanguage(nextLanguage: BotLanguage) {
    setLanguage(nextLanguage);
    setSource(languageTemplates[nextLanguage]);
  }

  async function runTrainingMatch() {
    const workingBot = selectedBot ?? buildDraftBot();
    try {
      const mirror = await runMirrorDuel(workingBot, trainingBot, config, options);
      setDuelResult(mirror.matches[0]);
      setBattleMatches(mirror.matches);
      setMirrorTotals(mirror.totals);
      setPage("battle");
      setMessage({ tone: "good", text: "Training match complete." });
    } catch (error) {
      setMessage({ tone: "bad", text: getErrorMessage(error) });
    }
  }

  async function runSelectedDuel() {
    const responder = runnableBots.find((item) => item.id === responderId);
    const proposer = runnableBots.find((item) => item.id === proposerId);
    if (!responder || !proposer) return;

    try {
      setShowResultModal(false);
      setBattlePhase("arming");
      setBattleTick(0);
      setDuelResult(null);
      setBattleMatches([]);
      setMirrorTotals([]);
      await delay(450);
      const mirror = await runMirrorDuel(responder, proposer, config, options);
      setDuelResult(mirror.matches[0]);
      setBattleMatches(mirror.matches);
      setBattlePhase("running");
      const totalBattleRounds = config.rounds * 2;
      const visualSteps = Math.min(totalBattleRounds, 120);
      const tickStep = Math.max(1, Math.ceil(totalBattleRounds / Math.max(1, visualSteps)));
      const roundDelay = Math.max(90, Math.min(220, Math.round(10000 / Math.max(1, visualSteps))));
      for (let tick = tickStep; tick <= totalBattleRounds; tick += tickStep) {
        setBattleTick(Math.min(tick, totalBattleRounds));
        await delay(roundDelay);
      }
      setBattleTick(totalBattleRounds);
      setMirrorTotals(mirror.totals);
      setBattlePhase("complete");
      setShowResultModal(true);
      setMessage({ tone: "good", text: "Hosted battle complete." });
    } catch (error) {
      setBattlePhase("idle");
      setMessage({ tone: "bad", text: getErrorMessage(error) });
    }
  }

  function forkBot(bot: BotProfile) {
    if (!user) {
      setMessage({ tone: "warn", text: "Login before forking a marketplace bot." });
      setPage("arena");
      return;
    }

    const forked: BotProfile = {
      ...bot,
      id: makeBotId(`${bot.name}-fork`),
      name: bot.id === "training-bot" ? "Training Bot Remix" : `${bot.name} Fork`,
      owner: `${user.name} (${user.uid})`,
      publicSource: false,
      savedAt: new Date().toISOString()
    };
    const nextBots = [forked, ...bots];
    setBots(nextBots);
    localStorage.setItem(botStorageKey, JSON.stringify(nextBots));
    setSelectedBotId(forked.id);
    setBotName(forked.name);
    setLanguage(forked.language);
    setSource(forked.source);
    setPublicSource(false);
    setPage("studio");
    setMessage({ tone: "good", text: `${forked.name} is now in your studio.` });
  }

  async function runTournament() {
    if (!user?.isAdmin) {
      setMessage({ tone: "warn", text: "Admin mode is required for tournaments." });
      return;
    }

    try {
      const result = await runRoundRobinTournament(runnableBots, config, options);
      setTournament(result);
      setMessage({ tone: "good", text: "Tournament complete." });
    } catch (error) {
      setMessage({ tone: "bad", text: getErrorMessage(error) });
    }
  }

  function buildDraftBot(): BotProfile {
    return {
      id: "draft-bot",
      name: botName.trim() || "Draft Bot",
      owner: user ? `${user.name} (${user.uid})` : "guest",
      language,
      source,
      publicSource,
      savedAt: new Date().toISOString()
    };
  }

  return (
    <main className="shell">
      <button className="menu-trigger" onClick={() => setNavOpen(true)} aria-label="Open navigation menu">
        <Menu size={20} />
        <span>{pages.find((item) => item.id === page)?.label}</span>
      </button>

      <div className="profile-corner">
        {user ? (
          <div className="identity">
            <div className="identity-card">
              <strong>{user.name}</strong>
              <span>{user.uid}</span>
            </div>
            <button className={user.isAdmin ? "icon-button active" : "icon-button"} onClick={toggleAdmin} title="Admin mode">
              <Crown size={18} />
            </button>
          </div>
        ) : (
          <div className="login-card">
            <input
              aria-label="Player name"
              placeholder="Player name"
              value={loginName}
              onChange={(event) => setLoginName(event.target.value)}
            />
            <button className="primary-button" onClick={handleLogin}>
              <LogIn size={18} /> Login
            </button>
          </div>
        )}
      </div>

      <div className={navOpen ? "drawer-backdrop open" : "drawer-backdrop"} onClick={() => setNavOpen(false)} />
      <aside
        className={navOpen ? "side-drawer open" : "side-drawer"}
        aria-hidden={!navOpen}
        inert={!navOpen}
        aria-label="Primary navigation"
      >
        <div className="drawer-head">
          <div>
            <p className="eyebrow">Navigate</p>
            <h3>Theory Arena</h3>
          </div>
          <button className="icon-button" onClick={() => setNavOpen(false)} aria-label="Close navigation">
            ×
          </button>
        </div>
        <nav className="drawer-nav">
          {pages.map((item) => (
            <button
              className={page === item.id ? "active" : ""}
              key={item.id}
              onClick={() => {
                setPage(item.id);
                setNavOpen(false);
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {message && <div className={`message ${message.tone}`}>{message.text}</div>}

      {page === "arena" && (
        <section className="arena-page page-grid">
          <header className="masthead">
            <div className="brand">
              <div className="brand-mark">
                <Swords size={23} />
              </div>
              <div>
                <p className="eyebrow">Theory Arena</p>
                <h1>Program bots for strategic games.</h1>
              </div>
            </div>
          </header>

          <div className="hero-panel">
            <div>
              <p className="eyebrow">Asymmetric Ultimatum</p>
              <h2>A competition bench for bots that bargain, bluff, and learn from public history.</h2>
              <p>
                Each submission ships one class for both sides. The responder sees the round and horizon; the proposer only sees
                past offers and outcomes.
              </p>
            </div>
            <div className="hero-actions">
              <button className="primary-button" onClick={() => setPage("studio")}>
                <Bot size={18} /> Write bot
              </button>
              <button className="ghost-button" onClick={() => setPage("marketplace")}>
                <Upload size={18} /> Marketplace
              </button>
              <button className="ghost-button" onClick={runTrainingMatch}>
                <FlaskConical size={18} /> Train draft
              </button>
            </div>
            <div className="equation-stack" aria-hidden="true">
              <span>πᵢ = Σ uᵢ(aₜ)</span>
              <span>P(accept | hₜ)</span>
              <span>argmaxₓ E[100 - x]</span>
            </div>
          </div>

          <div className="stat-row">
            <Stat label="Saved bots" value={bots.length} />
            <Stat label="Public sources" value={visiblePublicBots} />
            <Stat label="Rounds" value={config.rounds} />
            <Stat label="Live runtime" value="TS" />
          </div>

          <div className="two-column">
            <BotLibrary bots={bots} demoBots={demoBots} selectedBotId={selectedBotId} onLoad={loadBot} />
            <RunnerSettings config={config} options={options} setConfig={setConfig} setOptions={setOptions} />
          </div>
        </section>
      )}

      {page === "studio" && (
        <section className="studio-page">
          <div className="studio-toolbar">
            <div>
              <p className="eyebrow">Bot Studio</p>
              <h2>Write once. Play as proposer and responder.</h2>
            </div>
            <div className="button-row">
              <button className="ghost-button" onClick={() => setSource(languageTemplates[language])}>
                <RotateCcw size={18} /> Reset
              </button>
              <button className="primary-button" onClick={saveBot}>
                <Save size={18} /> Save
              </button>
            </div>
          </div>

          <div className="studio-layout">
            <div className="editor-panel">
              <div className="bot-meta">
                <input aria-label="Bot name" value={botName} onChange={(event) => setBotName(event.target.value)} />
                <div className="segmented">
                  {(["typescript", "python", "csharp"] as BotLanguage[]).map((item) => (
                    <button className={language === item ? "active" : ""} key={item} onClick={() => changeLanguage(item)}>
                      {item === "typescript" ? "TS" : item === "python" ? "PY" : "C#"}
                    </button>
                  ))}
                </div>
                <button className="visibility" onClick={() => setPublicSource(!publicSource)} title="Toggle source visibility">
                  {publicSource ? <Eye size={18} /> : <EyeOff size={18} />}
                  {publicSource ? "Public" : "Private"}
                </button>
              </div>

              <div className="runner-note">
                <CheckCircle2 size={18} />
                {canRunLive
                  ? "TypeScript bots run live in the browser. Python and C# are saved as adapter-ready templates."
                  : "This template can be saved now; live execution needs the language adapter runtime."}
              </div>

              <div className="editor-shell">
                <MonacoEditor
                  height="620px"
                  language={language === "csharp" ? "csharp" : language}
                  theme="vs-dark"
                  value={source}
                  beforeMount={configureMonaco}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    lineNumbersMinChars: 3,
                    scrollBeyondLastLine: false,
                    tabSize: 2
                  }}
                  onChange={(value) => setSource(value ?? "")}
                />
              </div>
            </div>

            <aside className="side-rail">
              <BotLibrary bots={bots} demoBots={demoBots} selectedBotId={selectedBotId} onLoad={loadBot} />
              <button className="primary-button full" onClick={runTrainingMatch}>
                <FlaskConical size={18} /> Train against template
              </button>
            </aside>
          </div>
        </section>
      )}

      {page === "marketplace" && (
        <section className="marketplace-page page-grid">
          <div className="market-header">
            <div>
              <p className="eyebrow">Bot Marketplace</p>
              <h2>Discover public strategies and fork rivals into your studio.</h2>
              <p className="body-copy">Only bots whose owners publish their source appear here. Private competitors stay hidden.</p>
            </div>
            <div className="market-controls">
              <input
                aria-label="Search marketplace"
                placeholder="Search bots"
                value={marketSearch}
                onChange={(event) => setMarketSearch(event.target.value)}
              />
              <select
                aria-label="Filter language"
                value={marketLanguage}
                onChange={(event) => setMarketLanguage(event.target.value as "all" | BotLanguage)}
              >
                <option value="all">All languages</option>
                <option value="typescript">TypeScript</option>
                <option value="python">Python</option>
                <option value="csharp">C#</option>
              </select>
              <select aria-label="Sort marketplace" value={marketSort} onChange={(event) => setMarketSort(event.target.value as typeof marketSort)}>
                <option value="rank">Rank</option>
                <option value="newest">Newest</option>
                <option value="name">Name</option>
              </select>
            </div>
          </div>

          <div className="market-grid">
            {marketplaceBots.map((bot, index) => (
              <MarketplaceCard
                bot={bot}
                key={bot.id}
                rank={index + 1}
                score={mirrorTotals.find((item) => item.botId === bot.id)?.totalScore ?? 0}
                onFork={forkBot}
              />
            ))}
          </div>
        </section>
      )}

      {page === "battle" && (
        <section className="duel-page split-page">
          <div className="quiet-panel">
            <p className="eyebrow">Battle Host</p>
            <h2>Create a duel room and watch the result unfold.</h2>
            <p className="body-copy">
              Select two bots, share the room with other users, then run a mirrored battle where both bots play both roles.
            </p>

            <div className="room-code">
              <span>Room</span>
              <strong>ROOM-{user?.uid.slice(-4).toUpperCase() ?? "DEMO"}</strong>
              <small>Invite spectators to watch this hosted battle.</small>
            </div>

            <div className="control-grid">
              <label className="field-label">
                Responder first
                <select value={responderId} onChange={(event) => setResponderId(event.target.value)}>
                  {runnableBots.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Proposer first
                <select value={proposerId} onChange={(event) => setProposerId(event.target.value)}>
                  {runnableBots.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <RunnerSettings compact config={config} options={options} setConfig={setConfig} setOptions={setOptions} />
            <button className="primary-button full launch-button" disabled={battlePhase === "arming" || battlePhase === "running"} onClick={runSelectedDuel}>
              {battlePhase === "running" ? <Zap size={18} /> : <Play size={18} />}
              {battlePhase === "running" ? "Battle running" : "Launch battle"}
            </button>
          </div>

          <div className="result-panel">
            <div className="battle-visual-grid">
              <BattleAnimation timeline={battleTimeline} phase={battlePhase} tick={battleTick} />
              <BattleProgressGraph matches={battleMatches} timeline={battleTimeline} totals={mirrorTotals} phase={battlePhase} tick={battleTick} totalRounds={config.rounds * 2} />
            </div>
            <BattleFeed timeline={battleTimeline} phase={battlePhase} tick={battleTick} />
            <Scoreboard totals={mirrorTotals} />
            <BattleReplay matches={battleMatches} />
          </div>
        </section>
      )}

      {page === "tournament" && (
        <section className="tournament-page split-page">
          <div className="quiet-panel">
            <p className="eyebrow">Tournament</p>
            <h2>Round-robin tournament.</h2>
            <p className="body-copy">Every bot faces every other bot in both roles, then standings sort by total score.</p>
            <div className={user?.isAdmin ? "admin-banner on" : "admin-banner"}>
              <Crown size={18} />
              {user?.isAdmin ? "Admin controls enabled" : "Use the crown in the header to enable admin controls"}
            </div>
            <button className="primary-button full" disabled={!user?.isAdmin} onClick={runTournament}>
              <Trophy size={18} /> Run tournament
            </button>
          </div>

          <TournamentBoard tournament={tournament} />
        </section>
      )}

      {page === "api" && (
        <section className="api-page">
          <div className="api-hero">
            <p className="eyebrow">Bot Contract</p>
            <h2>{gameCatalog[0].name}</h2>
            <p>{gameCatalog[0].scoring}</p>
          </div>
          <div className="api-grid">
            <ApiCard
              title="Class shape"
              icon={<BookOpen size={18} />}
              code={`class Bot {
  propose(ctx) { return 40; }
  respond(ctx) { return ctx.offer >= 35; }
}`}
            />
            <ApiCard
              title="Context"
              icon={<KeyRound size={18} />}
              code={`ctx.history
ctx.table.offers
ctx.table.acceptanceRate
ctx.currentRound // responder only
ctx.totalRounds  // responder only
ctx.offer        // responder only`}
            />
            <ApiCard title="Training bot" icon={<FlaskConical size={18} />} code={trainingBotSource} wide />
          </div>
        </section>
      )}

      {showResultModal && (
        <BattleResultModal totals={mirrorTotals} matches={battleMatches} onClose={() => setShowResultModal(false)} />
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function BotLibrary({
  bots,
  demoBots,
  selectedBotId,
  onLoad
}: {
  bots: BotProfile[];
  demoBots: BotProfile[];
  selectedBotId: string;
  onLoad: (botId: string) => void;
}) {
  return (
    <div className="library-panel">
      <div className="panel-title">
        <Library size={18} />
        <h3>Bot Library</h3>
      </div>
      {demoBots.map((item) => (
        <button className={selectedBotId === item.id ? "bot-row selected" : "bot-row"} key={item.id} onClick={() => onLoad(item.id)}>
          <span>{item.name}</span>
          <small>built-in demo · public</small>
        </button>
      ))}
      {bots.length === 0 && <div className="empty-mini">Saved bots will appear here.</div>}
      {bots.map((item) => (
        <button className={selectedBotId === item.id ? "bot-row selected" : "bot-row"} key={item.id} onClick={() => onLoad(item.id)}>
          <span>{item.name}</span>
          <small>
            {item.language.toUpperCase()} · {item.publicSource ? "public" : "private"}
          </small>
        </button>
      ))}
    </div>
  );
}

function MarketplaceCard({
  bot,
  rank,
  score,
  onFork
}: {
  bot: BotProfile;
  rank: number;
  score: number;
  onFork: (bot: BotProfile) => void;
}) {
  return (
    <article className="market-card">
      <div className="market-card-top">
        <span className="rank-chip">#{rank}</span>
        <span className="language-chip">{bot.language.toUpperCase()}</span>
      </div>
      <h3>{bot.name}</h3>
      <p>Owner: {bot.owner}</p>
      <div className="tag-row">
        <span>public source</span>
        <span>asymmetric</span>
        <span>ultimatum</span>
      </div>
      <div className="market-stats">
        <span>
          Score <strong>{score}</strong>
        </span>
        <span>
          Uploaded <strong>{new Date(bot.savedAt).toLocaleDateString()}</strong>
        </span>
      </div>
      <button className="ghost-button full" onClick={() => onFork(bot)}>
        <Download size={17} /> Fork bot
      </button>
    </article>
  );
}

function RunnerSettings({
  config,
  options,
  setConfig,
  setOptions,
  compact = false
}: {
  config: UltimatumConfig;
  options: RunnerOptions;
  setConfig: (config: UltimatumConfig) => void;
  setOptions: (options: RunnerOptions) => void;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "runner-card compact" : "runner-card"}>
      <div className="panel-title">
        <Shield size={18} />
        <h3>Match Controls</h3>
      </div>
      <label className="field-label">
        Rounds
        <input
          type="number"
          min={1}
          max={200}
          value={config.rounds}
          onChange={(event) => setConfig({ ...config, rounds: Number(event.target.value) })}
        />
      </label>
      <div className="toggle-grid">
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={options.banNetwork}
            onChange={(event) => setOptions({ ...options, banNetwork: event.target.checked })}
          />
          <Lock size={15} /> Network
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={options.banStorage}
            onChange={(event) => setOptions({ ...options, banStorage: event.target.checked })}
          />
          <Lock size={15} /> Storage
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={options.banDom}
            onChange={(event) => setOptions({ ...options, banDom: event.target.checked })}
          />
          <Lock size={15} /> DOM
        </label>
      </div>
    </div>
  );
}

function Scoreboard({ totals }: { totals: ReturnType<typeof combineScores> }) {
  if (!totals.length) {
    return (
      <div className="empty-state">
        <Users size={20} />
        Match scores appear here.
      </div>
    );
  }

  return (
    <div className="scoreboard">
      {totals.map((item, index) => (
        <div className="score-row" key={item.botId}>
          <span className="rank">#{index + 1}</span>
          <strong>{item.botName}</strong>
          <span>R {item.responderScore}</span>
          <span>P {item.proposerScore}</span>
          <b>{item.totalScore}</b>
          <div className="score-bar" style={{ width: `${Math.min(100, Math.max(8, item.totalScore / 20))}%` }} />
        </div>
      ))}
    </div>
  );
}

function BattleAnimation({
  timeline,
  phase = "idle",
  tick = 0
}: {
  timeline: BattleTimelineRow[];
  phase?: BattlePhase;
  tick?: number;
}) {
  const visibleTimeline = phase === "running" ? timeline.slice(0, tick) : timeline;
  const current = visibleTimeline.at(-1);
  const accepted = visibleTimeline.filter((item) => item.accepted).length;
  const rejected = visibleTimeline.length - accepted;
  const hot = phase === "arming" || phase === "running";

  return (
    <div className={`battle-viz ${hot ? "hot" : ""} ${phase === "complete" ? "complete" : ""}`} aria-label="Battle visualization">
      <div className="battle-stage-label">
        <span>{phase === "idle" ? "awaiting launch" : phase === "arming" ? "arming room" : phase === "running" ? `simulating round ${tick}` : "battle resolved"}</span>
      </div>
      <div className="bot-node left">
        <small>{current ? `Leg ${current.leg} responder` : "Responder"}</small>
        <strong>{current?.responderBotName ?? "select bot"}</strong>
      </div>
      <div className="pulse-lanes">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="bot-node right">
        <small>{current ? `Leg ${current.leg} proposer` : "Proposer"}</small>
        <strong>{current?.proposerBotName ?? "select bot"}</strong>
      </div>
      <div className="viz-equation">sum payoff - H_t - P(accept)</div>
      <div className="payoff-burst">
        <span>$x</span>
        <span>$100-x</span>
        <span>accept?</span>
      </div>
      <div className="viz-meter">
        <span style={{ width: timeline.length ? `${(visibleTimeline.length / timeline.length) * 100}%` : "34%" }} />
      </div>
      <div className="viz-caption">
        {timeline.length ? `${accepted} accepted - ${rejected} rejected` : "Battle pulses animate when a hosted duel runs."}
      </div>
    </div>
  );
}

function BattleFeed({ timeline, phase, tick }: { timeline: BattleTimelineRow[]; phase: BattlePhase; tick: number }) {
  const liveRows = phase === "running" ? timeline.slice(Math.max(0, tick - 8), tick) : timeline.slice(-8);

  return (
    <div className="battle-feed">
      <div className="panel-title">
        <Zap size={18} />
        <h3>{phase === "running" ? "Live Round Feed" : "Battle Feed"}</h3>
      </div>
      <div className="feed-rows">
        {liveRows.length === 0 && <div className="feed-empty">Launch a battle to stream offers, decisions, and payoff shifts.</div>}
        {liveRows.map((item, index) => (
          <div className="feed-row" key={`${item.round}-${index}`}>
            <span>L{item.leg}.R{item.round}</span>
            <strong>${item.offer}</strong>
            <em className={item.accepted ? "accepted" : "rejected"}>{item.accepted ? "accepted" : "rejected"}</em>
          </div>
        ))}
      </div>
    </div>
  );
}

function BattleProgressGraph({
  matches,
  timeline,
  totals,
  phase,
  tick,
  totalRounds
}: {
  matches: DuelResult[];
  timeline: BattleTimelineRow[];
  totals: ReturnType<typeof combineScores>;
  phase: BattlePhase;
  tick: number;
  totalRounds: number;
}) {
  const rows = phase === "running" ? timeline.slice(0, tick) : timeline;
  const botA = matches[0]?.responderBot.id ?? totals[0]?.botId ?? "bot-a";
  const botB = matches[0]?.proposerBot.id ?? totals[1]?.botId ?? "bot-b";
  const botAName = matches[0]?.responderBot.name ?? totals.find((item) => item.botId === botA)?.botName ?? "Bot A";
  const botBName = matches[0]?.proposerBot.name ?? totals.find((item) => item.botId === botB)?.botName ?? "Bot B";

  let botATotal = 0;
  let botBTotal = 0;
  const points = rows.map((row) => {
    botATotal += row.scores[botA] ?? 0;
    botBTotal += row.scores[botB] ?? 0;
    return {
      round: row.globalRound,
      responder: botATotal,
      proposer: botBTotal,
      accepted: row.accepted
    };
  });

  const maxScore = Math.max(100, ...points.flatMap((point) => [point.responder, point.proposer]));
  const width = 320;
  const height = 180;
  const padding = 24;
  const xFor = (round: number) => padding + ((round - 1) / Math.max(1, totalRounds - 1)) * (width - padding * 2);
  const yFor = (score: number) => height - padding - (score / maxScore) * (height - padding * 2);
  const graphPoints = downsamplePoints(points, 180);
  const dotPoints = downsamplePoints(points, 36);
  const responderPath = graphPoints.map((point) => `${xFor(point.round)},${yFor(point.responder)}`).join(" ");
  const proposerPath = graphPoints.map((point) => `${xFor(point.round)},${yFor(point.proposer)}`).join(" ");
  const latest = points.at(-1);

  return (
    <div className="progress-graph">
      <div className="graph-head">
        <div>
          <p className="eyebrow">Progress</p>
          <h3>Payoff trajectory</h3>
        </div>
        <span>{phase === "running" ? `R${tick}/${totalRounds}` : timeline.length ? `${timeline.length} rounds` : "idle"}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Cumulative payoff graph">
        <line className="axis-line" x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} />
        <line className="axis-line" x1={padding} y1={padding} x2={padding} y2={height - padding} />
        {[0.25, 0.5, 0.75].map((mark) => (
          <line
            className="grid-line"
            key={mark}
            x1={padding}
            y1={padding + mark * (height - padding * 2)}
            x2={width - padding}
            y2={padding + mark * (height - padding * 2)}
          />
        ))}
        {points.length > 0 && <polyline className="responder-line" points={responderPath} />}
        {points.length > 0 && <polyline className="proposer-line" points={proposerPath} />}
        {dotPoints.map((point) => (
          <circle
            className={point.accepted ? "accepted-dot" : "rejected-dot"}
            cx={xFor(point.round)}
            cy={yFor(Math.max(point.responder, point.proposer))}
            key={point.round}
            r="3"
          />
        ))}
      </svg>
      <div className="graph-legend">
        <span className="responder-key">{botAName} {latest?.responder ?? 0}</span>
        <span className="proposer-key">{botBName} {latest?.proposer ?? 0}</span>
      </div>
    </div>
  );
}

function downsamplePoints<T>(items: T[], maxItems: number) {
  if (items.length <= maxItems) return items;
  const step = (items.length - 1) / (maxItems - 1);
  return Array.from({ length: maxItems }, (_, index) => items[Math.round(index * step)]);
}

function buildBattleTimeline(matches: DuelResult[]): BattleTimelineRow[] {
  return matches.flatMap((match, matchIndex) =>
    match.history.map((round) => ({
      globalRound: matchIndex * match.config.rounds + round.round,
      leg: matchIndex + 1,
      round: round.round,
      offer: round.offer,
      accepted: round.accepted,
      responderBotId: match.responderBot.id,
      responderBotName: match.responderBot.name,
      proposerBotId: match.proposerBot.id,
      proposerBotName: match.proposerBot.name,
      scores: {
        [match.responderBot.id]: round.responderScore,
        [match.proposerBot.id]: round.proposerScore
      }
    }))
  );
}

function BattleResultModal({
  totals,
  matches,
  onClose
}: {
  totals: ReturnType<typeof combineScores>;
  matches: DuelResult[];
  onClose: () => void;
}) {
  const winner = totals[0];
  const timeline = buildBattleTimeline(matches);
  const accepted = timeline.filter((item) => item.accepted).length;
  const rounds = timeline.length;

  return (
    <div className="result-modal-backdrop" role="dialog" aria-modal="true" aria-label="Battle result">
      <div className="particle-field" aria-hidden="true">
        {Array.from({ length: 28 }, (_, index) => (
          <span key={index} style={{ "--i": index } as React.CSSProperties} />
        ))}
      </div>
      <div className="result-modal">
        <p className="eyebrow">Battle Complete</p>
        <h2>{winner ? `${winner.botName} wins the room` : "Battle resolved"}</h2>
        <div className="result-podium">
          {totals.slice(0, 3).map((line, index) => (
            <div className="podium-card" key={line.botId}>
              <span>#{index + 1}</span>
              <strong>{line.botName}</strong>
              <b>{line.totalScore}</b>
            </div>
          ))}
        </div>
        <div className="result-metrics">
          <span>{rounds} rounds</span>
          <span>{accepted} accepted</span>
          <span>{Math.max(0, rounds - accepted)} rejected</span>
        </div>
        <button className="primary-button full" onClick={onClose}>Back to battle</button>
      </div>
    </div>
  );
}

function BattleReplay({ matches }: { matches: DuelResult[] }) {
  if (!matches.length) return null;

  return (
    <div className="battle-replay-stack">
      <div className="replay-title">
        <h3>Mirrored battle replay</h3>
        <span>both bots play both roles</span>
      </div>
      {matches.map((match, index) => (
        <Replay key={match.id} result={match} leg={index + 1} />
      ))}
    </div>
  );
}

function Replay({ result, leg }: { result: DuelResult | null; leg?: number }) {
  if (!result) return null;
  const visibleHistory =
    result.history.length > 140 ? [...result.history.slice(0, 70), ...result.history.slice(-70)] : result.history;
  const omittedRows = Math.max(0, result.history.length - visibleHistory.length);

  return (
    <div className="replay">
      <div className="replay-title">
        <h3>
          {leg ? `Leg ${leg}: ` : ""}{result.responderBot.name} responds - {result.proposerBot.name} proposes
        </h3>
        <span>{result.config.rounds} rounds</span>
      </div>
      <div className="history-table">
        <div className="history-head">
          <span>Round</span>
          <span>Offer</span>
          <span>Outcome</span>
          <span>Responder</span>
          <span>Proposer</span>
        </div>
        {visibleHistory.map((item, index) => (
          <div className="history-row" key={`${item.round}-${index}`}>
            <span>{item.round}</span>
            <span>${item.offer}</span>
            <span className={item.accepted ? "accepted" : "rejected"}>{item.accepted ? "Accepted" : "Rejected"}</span>
            <span>{item.responderScore}</span>
            <span>{item.proposerScore}</span>
          </div>
        ))}
        {omittedRows > 0 && (
          <div className="history-row history-row-muted">
            <span>...</span>
            <span />
            <span>{omittedRows} middle rounds hidden</span>
            <span />
            <span />
          </div>
        )}
      </div>
    </div>
  );
}

function TournamentBoard({ tournament }: { tournament: TournamentResult | null }) {
  if (!tournament) {
    return (
      <div className="result-panel">
        <div className="empty-state tall">
          <Trophy size={22} />
          Tournament bracket is waiting.
        </div>
      </div>
    );
  }

  return (
    <div className="result-panel">
      <h3>Standings</h3>
      <Scoreboard totals={tournament.standings} />
      <h3>Match Board</h3>
      <div className="bracket">
        {tournament.matches.map((match) => (
          <div className="match-card" key={match.id}>
            <span>{match.responderBot.name}</span>
            <strong>{match.score.responder.totalScore}</strong>
            <small>responded against</small>
            <span>{match.proposerBot.name}</span>
            <strong>{match.score.proposer.totalScore}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function ApiCard({
  title,
  icon,
  code,
  wide = false
}: {
  title: string;
  icon: React.ReactNode;
  code: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "api-card wide" : "api-card"}>
      <div className="panel-title">
        {icon}
        <h3>{title}</h3>
      </div>
      <pre>{code}</pre>
    </div>
  );
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type MonacoLike = {
  languages: {
    typescript: {
      typescriptDefaults: {
        setDiagnosticsOptions: (options: Record<string, boolean>) => void;
      };
    };
  };
};

function configureMonaco(monaco: MonacoLike) {
  monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: true,
    noSyntaxValidation: false
  });
}
