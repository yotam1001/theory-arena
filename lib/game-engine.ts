export type BotLanguage = "typescript" | "python" | "csharp";

export type MatchHistoryEntry = {
  round: number;
  offer: number;
  accepted: boolean;
  responderScore: number;
  proposerScore: number;
};

export type UltimatumConfig = {
  rounds: number;
  pool: number;
  minOffer: number;
  maxOffer: number;
};

export type RunnerOptions = {
  moveTimeoutMs: number;
  banNetwork: boolean;
  banStorage: boolean;
  banDom: boolean;
};

export type BotProfile = {
  id: string;
  name: string;
  owner: string;
  language: BotLanguage;
  source: string;
  publicSource: boolean;
  savedAt: string;
};

export type ScoreLine = {
  botId: string;
  botName: string;
  responderScore: number;
  proposerScore: number;
  totalScore: number;
};

export type DuelResult = {
  id: string;
  responderBot: BotProfile;
  proposerBot: BotProfile;
  config: UltimatumConfig;
  history: MatchHistoryEntry[];
  score: {
    responder: ScoreLine;
    proposer: ScoreLine;
  };
};

export type TournamentResult = {
  id: string;
  createdAt: string;
  config: UltimatumConfig;
  standings: ScoreLine[];
  matches: DuelResult[];
};

type BotMoveContext = {
  role: "proposer" | "responder";
  pool: number;
  currentRound?: number;
  totalRounds?: number;
  offer?: number;
  history: MatchHistoryEntry[];
  table: {
    offers: number[];
    acceptedOffers: number[];
    rejectedOffers: number[];
    acceptanceRate: number;
    averageOffer: number;
  };
};

type RuntimeBot = {
  propose: (context: BotMoveContext) => number | Promise<number>;
  respond: (context: BotMoveContext) => boolean | Promise<boolean>;
};

export const defaultUltimatumConfig: UltimatumConfig = {
  rounds: 12,
  pool: 100,
  minOffer: 1,
  maxOffer: 99
};

export const defaultRunnerOptions: RunnerOptions = {
  moveTimeoutMs: 5000,
  banNetwork: true,
  banStorage: true,
  banDom: true
};

export const gameCatalog = [
  {
    id: "asymmetric-ultimatum",
    name: "Asymmetric Ultimatum",
    minPlayers: 2,
    maxPlayers: 2,
    roles: ["responder", "proposer"],
    scoring: "One match as proposer and one match as responder; summed total score.",
    supportedLanguages: ["typescript", "python", "csharp"] satisfies BotLanguage[]
  }
];

export const trainingBotSource = `class Bot {
  propose(ctx) {
    const roundCount = ctx.history.length;
    const accepted = ctx.table.acceptedOffers;
    const rejected = ctx.table.rejectedOffers;

    if (roundCount === 0) return 35;
    if (rejected.length > accepted.length) return 55;
    if (ctx.table.acceptanceRate > 0.75) return 25;
    return Math.round(ctx.table.averageOffer || 40);
  }

  respond(ctx) {
    const progress = ctx.currentRound / ctx.totalRounds;
    const lateRoundPremium = progress > 0.75 ? 10 : 0;
    const minimum = 30 + lateRoundPremium;
    return ctx.offer >= minimum;
  }
}`;

export const generousBotSource = `class Bot {
  propose(ctx) {
    const rejected = ctx.table.rejectedOffers.length;
    return clampOffer(48 + rejected * 4 + randomInt(-2, 2));
  }

  respond(ctx) {
    const early = ctx.currentRound <= Math.ceil(ctx.totalRounds * 0.35);
    return ctx.offer >= (early ? 28 : 38);
  }
}`;

export const hardlineBotSource = `class Bot {
  propose(ctx) {
    if (ctx.table.acceptanceRate > 0.7) return 18;
    if (ctx.table.rejectedOffers.length > ctx.table.acceptedOffers.length) return 31;
    return 24;
  }

  respond(ctx) {
    const finalTwo = ctx.totalRounds - ctx.currentRound < 2;
    return ctx.offer >= (finalTwo ? 55 : 42);
  }
}`;

export const adaptiveBotSource = `class Bot {
  propose(ctx) {
    const accepted = ctx.table.acceptedOffers;
    const rejected = ctx.table.rejectedOffers;
    if (!ctx.history.length) return 38;
    if (rejected.length && rejected.at(-1) >= ctx.table.averageOffer) return clampOffer(rejected.at(-1) + 6);
    if (accepted.length) return clampOffer(Math.min(...accepted) - 2);
    return 44;
  }

  respond(ctx) {
    const observedAverage = ctx.table.averageOffer || 34;
    const pressure = ctx.currentRound / ctx.totalRounds > 0.65 ? 8 : 0;
    return ctx.offer >= Math.max(30, observedAverage - 5 + pressure);
  }
}`;

export const randomWalkBotSource = `class Bot {
  propose(ctx) {
    const base = ctx.history.at(-1)?.offer ?? 35;
    const direction = ctx.table.acceptanceRate < 0.45 ? 1 : -1;
    return clampOffer(base + direction * randomInt(3, 9));
  }

  respond(ctx) {
    const noise = randomInt(-5, 7);
    const threshold = 34 + noise + (ctx.currentRound === ctx.totalRounds ? 10 : 0);
    return ctx.offer >= threshold;
  }
}`;

export const pythonTemplate = `class Bot:
    def propose(self, ctx):
        # ctx["history"] contains previous offers and outcomes.
        return 40

    def respond(self, ctx):
        # ctx["currentRound"] and ctx["totalRounds"] are visible only here.
        return ctx["offer"] >= 35`;

export const csharpTemplate = `public class Bot
{
    public int Propose(dynamic ctx)
    {
        return 40;
    }

    public bool Respond(dynamic ctx)
    {
        return ctx.offer >= 35;
    }
}`;

export function makeBotId(name: string) {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${crypto.randomUUID().slice(0, 8)}`;
}

export function createTrainingBot(owner = "arena"): BotProfile {
  return {
    id: "training-bot",
    name: "Training Bot",
    owner,
    language: "typescript",
    source: trainingBotSource,
    publicSource: true,
    savedAt: new Date("2026-01-01T00:00:00.000Z").toISOString()
  };
}

export function createDemoBots(owner = "arena"): BotProfile[] {
  const savedAt = new Date("2026-01-01T00:00:00.000Z").toISOString();
  return [
    createTrainingBot(owner),
    {
      id: "generous-gradient",
      name: "Generous Gradient",
      owner,
      language: "typescript",
      source: generousBotSource,
      publicSource: true,
      savedAt
    },
    {
      id: "hardline-theorem",
      name: "Hardline Theorem",
      owner,
      language: "typescript",
      source: hardlineBotSource,
      publicSource: true,
      savedAt
    },
    {
      id: "adaptive-prior",
      name: "Adaptive Prior",
      owner,
      language: "typescript",
      source: adaptiveBotSource,
      publicSource: true,
      savedAt
    },
    {
      id: "random-walk",
      name: "Random Walk",
      owner,
      language: "typescript",
      source: randomWalkBotSource,
      publicSource: true,
      savedAt
    }
  ];
}

export async function runDuel(
  responderBot: BotProfile,
  proposerBot: BotProfile,
  config: UltimatumConfig,
  options: RunnerOptions
): Promise<DuelResult> {
  const responder = buildRuntimeBot(responderBot, options);
  const proposer = buildRuntimeBot(proposerBot, options);
  const history: MatchHistoryEntry[] = [];

  for (let round = 1; round <= config.rounds; round += 1) {
    const proposerContext: BotMoveContext = {
      role: "proposer",
      pool: config.pool,
      history: [...history],
      table: summarizeHistory(history)
    };
    const rawOffer = await withTimeout(
      Promise.resolve(proposer.propose(proposerContext)),
      options.moveTimeoutMs,
      `${proposerBot.name} timed out while proposing.`
    );
    const offer = normalizeOffer(rawOffer, config);

    const responderContext: BotMoveContext = {
      role: "responder",
      pool: config.pool,
      currentRound: round,
      totalRounds: config.rounds,
      offer,
      history: [...history],
      table: summarizeHistory(history)
    };
    const accepted = Boolean(
      await withTimeout(
        Promise.resolve(responder.respond(responderContext)),
        options.moveTimeoutMs,
        `${responderBot.name} timed out while responding.`
      )
    );

    history.push({
      round,
      offer,
      accepted,
      responderScore: accepted ? offer : 0,
      proposerScore: accepted ? config.pool - offer : 0
    });
  }

  const responderScore = history.reduce((sum, item) => sum + item.responderScore, 0);
  const proposerScore = history.reduce((sum, item) => sum + item.proposerScore, 0);

  return {
    id: crypto.randomUUID(),
    responderBot,
    proposerBot,
    config,
    history,
    score: {
      responder: {
        botId: responderBot.id,
        botName: responderBot.name,
        responderScore,
        proposerScore: 0,
        totalScore: responderScore
      },
      proposer: {
        botId: proposerBot.id,
        botName: proposerBot.name,
        responderScore: 0,
        proposerScore,
        totalScore: proposerScore
      }
    }
  };
}

export async function runMirrorDuel(
  botA: BotProfile,
  botB: BotProfile,
  config: UltimatumConfig,
  options: RunnerOptions
) {
  const first = await runDuel(botA, botB, config, options);
  const second = await runDuel(botB, botA, config, options);

  return {
    matches: [first, second],
    totals: combineScores([first, second])
  };
}

export async function runRoundRobinTournament(
  bots: BotProfile[],
  config: UltimatumConfig,
  options: RunnerOptions
): Promise<TournamentResult> {
  const matches: DuelResult[] = [];

  for (let i = 0; i < bots.length; i += 1) {
    for (let j = i; j < bots.length; j += 1) {
      const botA = bots[i];
      const botB = bots[j];
      const mirror = await runMirrorDuel(botA, botB, config, options);
      matches.push(...mirror.matches);
    }
  }

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    config,
    standings: combineScores(matches).sort((a, b) => b.totalScore - a.totalScore),
    matches
  };
}

export function combineScores(matches: DuelResult[]): ScoreLine[] {
  const byBot = new Map<string, ScoreLine>();

  for (const match of matches) {
    for (const line of [match.score.responder, match.score.proposer]) {
      const existing =
        byBot.get(line.botId) ??
        ({
          botId: line.botId,
          botName: line.botName,
          responderScore: 0,
          proposerScore: 0,
          totalScore: 0
        } satisfies ScoreLine);

      existing.responderScore += line.responderScore;
      existing.proposerScore += line.proposerScore;
      existing.totalScore += line.totalScore;
      byBot.set(line.botId, existing);
    }
  }

  return [...byBot.values()].sort((a, b) => b.totalScore - a.totalScore);
}

function summarizeHistory(history: MatchHistoryEntry[]): BotMoveContext["table"] {
  const offers = history.map((item) => item.offer);
  const acceptedOffers = history.filter((item) => item.accepted).map((item) => item.offer);
  const rejectedOffers = history.filter((item) => !item.accepted).map((item) => item.offer);

  return {
    offers,
    acceptedOffers,
    rejectedOffers,
    acceptanceRate: history.length ? acceptedOffers.length / history.length : 0,
    averageOffer: offers.length ? offers.reduce((sum, offer) => sum + offer, 0) / offers.length : 0
  };
}

function normalizeOffer(value: number, config: UltimatumConfig) {
  if (!Number.isFinite(value)) return config.minOffer;
  return Math.max(config.minOffer, Math.min(config.maxOffer, Math.round(value)));
}

function buildRuntimeBot(profile: BotProfile, options: RunnerOptions): RuntimeBot {
  if (profile.language !== "typescript") {
    throw new Error(
      `${profile.language.toUpperCase()} runner is registered as a future adapter. Use the TypeScript editor for live browser matches in this version.`
    );
  }

  const blockedNetwork = () => {
    throw new Error("Network APIs are blocked for this match.");
  };
  const blockedStorage = () => {
    throw new Error("Storage APIs are blocked for this match.");
  };
  const blockedDom = () => {
    throw new Error("DOM APIs are blocked for this match.");
  };

  const makeBot = new Function(
    "randomInt",
    "clampOffer",
    "fetch",
    "XMLHttpRequest",
    "localStorage",
    "sessionStorage",
    "document",
    "window",
    `${profile.source}; return new Bot();`
  );

  const bot = makeBot(
    randomInt,
    clampOffer,
    options.banNetwork ? blockedNetwork : globalThis.fetch,
    options.banNetwork ? blockedNetwork : globalThis.XMLHttpRequest,
    options.banStorage ? blockedStorage : globalThis.localStorage,
    options.banStorage ? blockedStorage : globalThis.sessionStorage,
    options.banDom ? blockedDom : globalThis.document,
    options.banDom ? blockedDom : globalThis.window
  ) as RuntimeBot;

  if (typeof bot.propose !== "function" || typeof bot.respond !== "function") {
    throw new Error("Bot must define propose(ctx) and respond(ctx) methods.");
  }

  return bot;
}

function randomInt(min: number, max: number) {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  return Math.floor(Math.random() * (high - low + 1)) + low;
}

function clampOffer(value: number) {
  return Math.max(1, Math.min(99, Math.round(value)));
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  let timeoutId: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(message)), ms);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}
