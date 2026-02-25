import { BadgeId, ConceptCatalogEntry, ConceptId, MissionDefinition, TeamGameState } from "@/lib/types";

export const ACTIVE_STUDENT_WINDOW_MS = 8 * 60 * 1000;
export const STUCK_TEAM_WINDOW_MS = 3 * 60 * 1000;

export const INITIAL_TEAM_STATE: TeamGameState = {
  budget: 100,
  cash: 50,
  fans: 50,
  wins: 0,
  rosterSlots: 5,
  draftPicks: 2,
  sideQuestPoints: 0
};

export const CONCEPT_ORDER: ConceptId[] = ["cap", "flow", "data", "draft"];

export const CONCEPT_TO_BADGE: Record<ConceptId, BadgeId> = {
  cap: "CAP",
  flow: "FLOW",
  data: "DATA",
  draft: "DRAFT"
};

export const MISSIONS: MissionDefinition[] = [
  {
    id: "cap-crunch",
    title: "Cap Crunch",
    introText:
      "Your new team wants three star players, but your cap budget is tight. Pick the approach that keeps your team legal.",
    dataPanel: {
      "Cap Budget": "100",
      "Current Spend": "78",
      "Open Roster Slots": "2"
    },
    decisions: [
      {
        id: "safe-signings",
        label: "Sign two balanced players (22 total)",
        feedback: "You stayed under the cap and kept flexibility for later.",
        effects: { budget: -22, wins: 1, fans: 2, scoreDelta: 6 }
      },
      {
        id: "star-splash",
        label: "Sign one expensive star (28)",
        feedback: "Big attention now, but your cap room shrinks quickly.",
        effects: { budget: -28, wins: 1, fans: 4, scoreDelta: 4 }
      }
    ]
  },
  {
    id: "contract-choice",
    title: "Contract Choice",
    introText:
      "Your best player asks for a new deal. Choose between long-term security or short-term flexibility.",
    dataPanel: {
      "Player Request": "3 years at lower annual cost",
      "Alternative": "1 year at higher annual cost",
      "Pressure": "Need cap room next mission"
    },
    decisions: [
      {
        id: "long-deal",
        label: "Take 3-year stable deal",
        feedback: "You reduce this season cost, but you lock future flexibility.",
        effects: { budget: 8, cash: -4, wins: 1, scoreDelta: 5 }
      },
      {
        id: "short-deal",
        label: "Take 1-year expensive deal",
        feedback: "You pay more now, but you stay flexible for later decisions.",
        effects: { budget: -6, cash: -8, fans: 1, scoreDelta: 5 }
      }
    ],
    unlockConcept: "cap"
  },
  {
    id: "revenue-mix",
    title: "Revenue Mix",
    introText:
      "You need money coming in. Choose a revenue strategy for this month.",
    dataPanel: {
      "Goal": "Increase cash without losing fan trust",
      "Options": "Ticket push or sponsor campaign",
      "Current Cash": "Use your tracker"
    },
    decisions: [
      {
        id: "tickets-first",
        label: "Family ticket bundles",
        feedback: "Ticket sales rise and fan loyalty grows.",
        effects: { cash: 16, fans: 5, scoreDelta: 8 }
      },
      {
        id: "sponsor-first",
        label: "One large sponsor deal",
        feedback: "Cash spikes quickly, but some fans feel over-commercialized.",
        effects: { cash: 22, fans: -2, scoreDelta: 6 }
      }
    ]
  },
  {
    id: "expense-pressure",
    title: "Expense Pressure",
    introText:
      "Costs are rising. Decide where to spend this week to protect performance.",
    dataPanel: {
      "Incoming Revenue": "+10 guaranteed",
      "Must Pay": "Travel + operations",
      "Decision": "Training focus or marketing focus"
    },
    decisions: [
      {
        id: "training-focus",
        label: "Spend more on training and recovery",
        feedback: "Performance improves and wins increase.",
        effects: { cash: -12, wins: 2, fans: 1, scoreDelta: 9 }
      },
      {
        id: "marketing-focus",
        label: "Spend more on ads and social campaigns",
        feedback: "Fan growth improves but on-court progress is slower.",
        effects: { cash: -8, fans: 5, wins: 0, scoreDelta: 7 }
      }
    ],
    unlockConcept: "flow"
  },
  {
    id: "stats-lineup",
    title: "Stats Lineup",
    introText:
      "Pick tonight's lineup using numbers, not hype.",
    dataPanel: {
      "Option A": "High points, high turnovers",
      "Option B": "Balanced efficiency",
      "Goal": "Maximize total impact"
    },
    decisions: [
      {
        id: "hype-lineup",
        label: "Go with the top scorer lineup",
        feedback: "You score a lot, but mistakes hurt consistency.",
        effects: { wins: 0, fans: 2, scoreDelta: 4 }
      },
      {
        id: "efficient-lineup",
        label: "Go with the efficient lineup",
        feedback: "Fewer mistakes and better team results.",
        effects: { wins: 2, fans: 1, scoreDelta: 10 }
      }
    ]
  },
  {
    id: "matchup-adjust",
    title: "Matchup Adjust",
    introText:
      "The opponent changed strategy. Adapt your lineup using data.",
    dataPanel: {
      "Opponent": "Strong in transition",
      "Need": "Lower turnovers and better defense",
      "Hint": "Read both stat lines"
    },
    decisions: [
      {
        id: "stay-same",
        label: "Keep previous lineup",
        feedback: "Consistency helps, but matchup weaknesses remain.",
        effects: { wins: 1, fans: 1, scoreDelta: 5 }
      },
      {
        id: "adjust-data",
        label: "Switch using matchup analytics",
        feedback: "Data-guided changes improve your results.",
        effects: { wins: 2, fans: 1, scoreDelta: 9 }
      }
    ],
    unlockConcept: "data"
  },
  {
    id: "draft-table",
    title: "Draft Table",
    introText:
      "Draft day: choose immediate help, long-term upside, or trade the pick.",
    dataPanel: {
      "Draft Picks": "Use your tracker",
      "Need": "Balance now vs future",
      "Trade Offer": "Veteran role player"
    },
    decisions: [
      {
        id: "safe-rookie",
        label: "Draft the ready-now rookie",
        feedback: "You gain immediate stability this season.",
        effects: { draftPicks: -1, wins: 1, scoreDelta: 7 }
      },
      {
        id: "high-upside",
        label: "Draft the high-upside prospect",
        feedback: "Higher long-term ceiling with short-term risk.",
        effects: { draftPicks: -1, fans: 3, sideQuestPoints: 2, scoreDelta: 8 }
      }
    ],
    unlockConcept: "draft"
  },
  {
    id: "final-gm-call",
    title: "Final GM Call",
    introText:
      "Final week: make one complete franchise decision that balances cap, business, analytics, and draft growth.",
    dataPanel: {
      "Requirement": "Finish with positive budget and cash",
      "Target": "At least 6 wins by season end",
      "Focus": "Use everything you learned"
    },
    decisions: [
      {
        id: "balanced-finish",
        label: "Balanced strategy across all areas",
        feedback: "Strong execution. Your franchise is stable and competitive.",
        effects: { wins: 2, fans: 3, cash: 6, scoreDelta: 12 }
      },
      {
        id: "all-in-finish",
        label: "All-in short-term push",
        feedback: "You surge quickly but spend heavy resources.",
        effects: { wins: 3, cash: -10, budget: -4, scoreDelta: 10 }
      }
    ]
  }
];

export const CONCEPT_CATALOG: Record<ConceptId, ConceptCatalogEntry> = {
  cap: {
    id: "cap",
    title: "Caps & Contracts",
    definition: "A salary cap is a spending limit, and contracts decide how much and how long players are paid.",
    missionConnection:
      "In the first two missions, your team could not sign everyone because your spending had a limit.",
    example: "If your cap is 100, signing players totaling 105 means you are over the limit.",
    questions: [
      {
        id: "cap-q1",
        prompt: "Why does a team use a salary cap?",
        correctChoiceId: "cap-q1-b",
        choices: [
          { id: "cap-q1-a", text: "So every team can spend unlimited money", misconceptionTag: "cap-unlimited" },
          { id: "cap-q1-b", text: "To keep spending rules fair across teams" },
          { id: "cap-q1-c", text: "To remove all player contracts", misconceptionTag: "cap-removes-contracts" }
        ]
      },
      {
        id: "cap-q2",
        prompt: "What is one tradeoff of a long contract?",
        correctChoiceId: "cap-q2-c",
        choices: [
          { id: "cap-q2-a", text: "It always costs less every season", misconceptionTag: "contract-always-cheaper" },
          { id: "cap-q2-b", text: "It removes all risk for the team", misconceptionTag: "contract-no-risk" },
          { id: "cap-q2-c", text: "It can reduce future flexibility" }
        ]
      }
    ]
  },
  flow: {
    id: "flow",
    title: "Money in Motion",
    definition: "Leagues and teams are businesses where money comes in, gets shared, and gets spent.",
    missionConnection:
      "In revenue and expense missions, you saw that cash goes up or down based on business choices.",
    example: "More ticket sales and sponsor deals increase cash, while payroll and travel reduce cash.",
    questions: [
      {
        id: "flow-q1",
        prompt: "Which is an example of money coming in?",
        correctChoiceId: "flow-q1-a",
        choices: [
          { id: "flow-q1-a", text: "Ticket sales" },
          { id: "flow-q1-b", text: "Team travel costs", misconceptionTag: "revenue-vs-expense" },
          { id: "flow-q1-c", text: "Player payroll", misconceptionTag: "revenue-vs-expense" }
        ]
      },
      {
        id: "flow-q2",
        prompt: "Why can a business decision affect team performance?",
        correctChoiceId: "flow-q2-b",
        choices: [
          { id: "flow-q2-a", text: "Because wins never depend on budget", misconceptionTag: "budget-no-impact" },
          { id: "flow-q2-b", text: "Spending choices can change training, staff, and results" },
          { id: "flow-q2-c", text: "Because expenses are always bad", misconceptionTag: "expenses-always-bad" }
        ]
      }
    ]
  },
  data: {
    id: "data",
    title: "Analytics",
    definition: "Analytics means using numbers to make better decisions.",
    missionConnection:
      "In lineup missions, the flashy scorer was not always the best total choice.",
    example: "A player with fewer points but low turnovers may help your team win more.",
    questions: [
      {
        id: "data-q1",
        prompt: "What is the best way to use analytics?",
        correctChoiceId: "data-q1-c",
        choices: [
          { id: "data-q1-a", text: "Use only one stat every time", misconceptionTag: "single-stat-decision" },
          { id: "data-q1-b", text: "Ignore stats and pick by popularity", misconceptionTag: "ignore-data" },
          { id: "data-q1-c", text: "Compare several stats for the matchup" }
        ]
      },
      {
        id: "data-q2",
        prompt: "Why can lower turnovers matter?",
        correctChoiceId: "data-q2-a",
        choices: [
          { id: "data-q2-a", text: "Fewer mistakes can improve team outcomes" },
          { id: "data-q2-b", text: "Turnovers do not affect games", misconceptionTag: "turnovers-no-impact" },
          { id: "data-q2-c", text: "Only points matter", misconceptionTag: "points-only" }
        ]
      }
    ]
  },
  draft: {
    id: "draft",
    title: "Draft Strategy",
    definition: "The draft lets teams add new talent and balance short-term and long-term goals.",
    missionConnection:
      "At the draft table, you had to choose between immediate help, upside, or trading the pick.",
    example: "A ready-now rookie can help quickly, while a high-upside rookie may pay off later.",
    questions: [
      {
        id: "draft-q1",
        prompt: "What is a common draft tradeoff?",
        correctChoiceId: "draft-q1-b",
        choices: [
          { id: "draft-q1-a", text: "Draft picks are never valuable", misconceptionTag: "pick-no-value" },
          { id: "draft-q1-b", text: "Immediate impact versus long-term upside" },
          { id: "draft-q1-c", text: "Every rookie helps equally", misconceptionTag: "rookies-equal" }
        ]
      },
      {
        id: "draft-q2",
        prompt: "Why might a team trade a draft pick?",
        correctChoiceId: "draft-q2-c",
        choices: [
          { id: "draft-q2-a", text: "Because picks are not part of team building", misconceptionTag: "pick-not-team-building" },
          { id: "draft-q2-b", text: "Because drafting is always bad", misconceptionTag: "draft-always-bad" },
          { id: "draft-q2-c", text: "To get a player that fits immediate team needs" }
        ]
      }
    ]
  }
};
