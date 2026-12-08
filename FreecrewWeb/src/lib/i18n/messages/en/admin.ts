import type { Messages } from "../fr";

/** Admin panel (/admin), visible only to Freecrew administrators. */
export const admin: Messages["admin"] = {
  metaTitle: "Admin panel",
  title: "Admin panel",
  intro: "Freecrew's numbers, read only. No email address is shown.",
  profileLink: "Open the admin panel",
  profileLinkHint: "You are a Freecrew admin.",
  generated: (when: string) => `Numbers computed at ${when}`,
  refresh: "Refresh",
  showTests: "Include test accounts",
  hideTests: "Hide test accounts",
  testsNote: (n: number) =>
    `${n} test account${n === 1 ? " is" : "s are"} (@example.com, @floriders.com) left out of the numbers.`,
  testsIncluded: "Test accounts are included in the numbers.",
  error: "Could not load the statistics. Has migration 0028 been applied?",

  kpi: {
    users: "Accounts",
    new7: "New (7 days)",
    new30: "New (30 days)",
    active7: "Active (7 days)",
    active30: "Active (30 days)",
    onboarded: "Finished welcome",
    ofUsers: (pct: number) => `${pct}% of accounts`,
  },

  weeklyTitle: "Sign-ups per week",
  weeklyHint: "The last 12 weeks, Monday to Sunday.",
  weekOf: (date: string, n: number) => `Week of ${date}: ${n} sign-up${n === 1 ? "" : "s"}`,

  sourcesTitle: "Where people come from",
  sourcesHint:
    "Add ?src=… to your link (Instagram bio, poster…): every account created after following that link is counted here.",
  sourceUnknown: "Direct or unknown",
  sourcesEmpty: "No accounts yet.",
  linkExamples: "Links to copy",

  groupsTitle: "Groups",
  groups: {
    total: "Groups created",
    withFriends: "With at least 2 members",
    usersInGroup: "Accounts in a group",
  },

  plansTitle: "Plans",
  plans: {
    total: "Plans proposed",
    last30: "Proposed (30 days)",
    upcoming: "Upcoming",
    yesVotes: "“Yes” answers",
  },

  featuresTitle: "Features used",
  featuresHint: "Number of accounts using each feature.",
  features: {
    schedule: "Schedule filled in",
    places: "Saved places",
    deadlines: "Exams or assignments",
    google: "Google Calendar",
    outlook: "Outlook",
    subscriptions: "Subscribed calendars",
    push: "Notifications (mobile app)",
  },

  reportsTitle: "Reports",
  reportsHint:
    "Members reported from a group (App Store rule 1.2). Respond within 24 hours: write to the person, or delete the account in Supabase if needed.",
  reportsEmpty: "No reports.",
  reportsError: "Reports unavailable (migration 0029 not applied yet?).",
  reportsBy: (name: string) => `by ${name}`,
  reportsIn: (group: string) => `in “${group}”`,
  reportsTotal: (n: number) => `${n} report${n > 1 ? "s" : ""} in total`,

  recentTitle: "Latest accounts",
  recent: {
    user: "Account",
    created: "Created",
    lastSeen: "Seen",
    source: "Source",
    groups: "Groups",
    never: "never",
    test: "test",
    notOnboarded: "welcome not finished",
  },
  recentEmpty: "No accounts yet.",
};
