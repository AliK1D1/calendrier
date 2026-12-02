import type { Messages } from "../fr";

/** About page (/a-propos). Must stay as true as the French version: change both together. */
export const about: Messages["about"] = {
  metaTitle: "About and your data",
  metaDescription:
    "What Freecrew is, how it works, what data is kept, who can see it and where it goes.",
  back: "Home",
  title: "About Freecrew",
  intro:
    "Freecrew helps a group of friends find times to meet that actually work: the app compares your schedules, accounts for everyone's travel time and suggests a realistic time and place. It is a free student project, made in Quebec.",

  howTitle: "How it works",
  how: [
    {
      title: "Your schedule",
      text: "Add your classes, work and activities by hand or by importing an .ics file (Omnivox, Google Calendar, Outlook…).",
    },
    {
      title: "Your places",
      text: "Add the places you often go (home, college, work). They are used to estimate travel times.",
    },
    {
      title: "Your group",
      text: "Create a group and share the invite link with your friends.",
    },
    {
      title: "A realistic time",
      text: "Freecrew looks for times when everyone is free long enough, travel included, and suggests a place. The group votes, then the plan is confirmed.",
    },
  ],
  howMore:
    "Freecrew can also suggest study sessions before your exams and assignments, around your classes and outings.",

  creatorTitle: "Who makes Freecrew",
  creatorName: "Ali",
  creatorRole: "The guy who codes Freecrew",
  creatorText: [
    "Hey, I'm Ali, a CEGEP student. Freecrew started with a dumb problem: finding a time to see my friends took like 40 texts, and half the time we ended up doing nothing.",
    "Other apps just tell you when you're free. Like, I've got a one-hour break at school? Don't suggest chilling with my friend in Montreal, I don't have time for that.",
    "So I built Freecrew: it checks everyone's schedule and travel time, then suggests a time that actually works. Basically, fewer texts, more hangouts.",
  ],
  creatorSignoff: "See you at the next hangout,",

  dataTitle: "Your data, plainly",
  dataIntro:
    "Here is exactly what Freecrew keeps, who can see it and which services receive it. No legal jargon: only what the code really does.",

  promisesTitle: "In short",
  promises: [
    "No ads, and your data is never sold or shared for advertising.",
    "No analytics or tracking tools (no Google Analytics, no Facebook pixel).",
    "Your password is never visible, not even to us: Supabase stores it hashed.",
    "Everything goes over an encrypted connection (HTTPS).",
    "Your email is never shown to other members.",
  ],

  storedTitle: "What is kept",
  stored: [
    { label: "Your account", text: "Email, username, display name and password (hashed)." },
    {
      label: "Your schedule",
      text: "Your blocks (title, day, times, place), availability you add by hand and the events of calendars you subscribe to.",
    },
    {
      label: "Your places",
      text: "The name and position (latitude, longitude) of the places you add, including your home if you set it.",
    },
    {
      label: "Your groups and plans",
      text: "The groups you belong to, the plans proposed and your votes.",
    },
    {
      label: "Your preferences",
      text: "Travel mode, hours when you don't go out, study preferences, upcoming exams and assignments.",
    },
    {
      label: "If you connect Outlook or Google Calendar",
      text: "The account address, the chosen calendars, an encrypted access token (AES-256), and for the next 8 weeks the title, start and end of your busy events. Never their place, description or guests. If you pick where a title happens (“Chemistry” → your college), the app remembers that choice.",
    },
    {
      label: "If you use the mobile app",
      text: "A notification token for your phone, to send you reminders.",
    },
  ],
  storedNote:
    "Your colours and theme (light, dark) stay on your device only. Cookies are used only to keep you signed in and remember your language.",

  whoTitle: "Who can see what",
  who: [
    {
      label: "You",
      text: "Everything that is yours.",
    },
    {
      label: "Members of your groups",
      text: "Your name, when and where you are busy, your places and your votes. By default your block titles are hidden: they only see “Busy” (setting in Profile, Privacy).",
    },
    {
      label: "Only you, never the group",
      text: "Your exams and assignments, study preferences, Outlook and Google Calendar connections (and their event titles: the group only sees “Busy”), subscribed calendar links and email.",
    },
    {
      label: "Everyone else",
      text: "Nothing. Someone who is not in your group sees none of your data.",
    },
  ],
  whoNote:
    "These rules are enforced by the database itself (Row Level Security), not just by the interface: even by going around the website, nobody can read the data of a group they are not in.",

  whereTitle: "Where your data goes",
  whereIntro:
    "Freecrew has no servers of its own: it relies on these services. Each one receives only what is written here.",
  where: [
    {
      name: "Supabase",
      role: "Database and accounts",
      text: "All the data listed above. Hosted on Amazon Web Services in Oregon (United States), encrypted on disk.",
    },
    {
      name: "Vercel",
      role: "Website hosting",
      text: "Runs the website (an American company). Your requests go through it, as with any website.",
    },
    {
      name: "OpenStreetMap (Nominatim)",
      role: "Address search",
      text: "The text you type to search for a place. The search goes through our server, so your IP address is not sent.",
    },
    {
      name: "OpenStreetMap (map)",
      role: "Map images",
      text: "Your browser downloads map images directly from OpenStreetMap, which therefore sees your IP address and the area shown. On iPhone, the mobile app uses Apple's map instead.",
    },
    {
      name: "OpenRouteService and Google Maps (Routes)",
      role: "Travel times",
      text: "Only start and end coordinates and a time, to compute a route (and “Leave at …” for plans). Sent by our server: not your name, email or IP address.",
    },
    {
      name: "Microsoft (Outlook)",
      role: "Only if you connect it",
      text: "Freecrew reads your calendar read-only and never writes to it. You can disconnect Outlook at any time in Profile.",
    },
    {
      name: "Google (Google Calendar)",
      role: "Only if you connect it",
      text: "Freecrew reads your events read-only (title, start, end) to fill your schedule, and never writes to your calendar. This data is used only for that: it is never sold, shared, used for ads or used to train AI. You can disconnect Google Calendar at any time in Profile (everything is erased), and remove access in your Google account.",
    },
    {
      name: "Subscribed calendars (.ics)",
      role: "Only if you add one",
      text: "Our server downloads the link you gave to read your events. Nothing is sent to that site.",
    },
    {
      name: "Expo (with Apple and Google)",
      role: "Mobile app notifications",
      text: "Your phone's token and the notification text (for example a plan's time), long enough to deliver it.",
    },
  ],

  controlTitle: "What you control",
  control: [
    "Edit or delete your blocks, places and availability whenever you want.",
    "Hide or show your block titles to the group (Profile, Privacy).",
    "Leave a group: you drop out of its searches.",
    "Disconnect Outlook or Google Calendar, or remove a subscribed calendar: its events are erased from the app.",
  ],

  keepTitle: "How long we keep your data",
  keep: [
    "Your data is kept as long as your account exists, because the app needs it to work. Nothing is erased automatically after a set time: an old plan or a past block stays until you erase it or delete your account.",
    "Events from Outlook, Google Calendar and your subscribed calendars are fully replaced at each update: old copies are not kept.",
    "At most 10 notification tokens are kept per account (one per phone): the oldest ones are erased.",
    "When you delete your account, everything is erased right away.",
  ],

  deleteTitle: "Delete your account",
  deleteHow:
    "On the website, go to Profile, at the very bottom: “Delete my account”. In the mobile app, it is in the Profile tab, under “Sign out”. Confirm, and it's done.",
  deleteWhat: [
    "Your account and everything that is yours are erased right away and for good: schedule, places, availability, exams and assignments, preferences, votes, Outlook and Google Calendar connections (and their tokens), subscribed calendars and notification tokens.",
    "Plans you proposed are erased for everyone, with their votes.",
    "Groups you created carry on without you: another member becomes the admin. A group is erased only if you were its last member.",
    "There is no grace period: a deleted account cannot be recovered.",
    "Access you gave Google or Microsoft is not removed on their side: you can remove it in your Google or Microsoft account settings.",
  ],

  contactTitle: "Contact us",
  contactText:
    "A question about your data, a request to see, correct or erase it, or a problem? Write to us:",
  contactNone: "The contact address isn't shown here yet. In the meantime, use the help page.",
  contactOfficer:
    "Freecrew's person in charge of the protection of personal information is Ali, who codes the app.",
  contactHelp: "Help page",

  limitsTitle: "What we don't promise",
  limits: [
    "Freecrew is a student project, not a company: there is no 24/7 security team.",
    "Data is stored in the United States (Supabase, Vercel), not in Canada.",
    "A subscribed calendar's link (.ics) is stored as is: only you can read it, but it is not separately encrypted.",
  ],

  updated: "Last updated: December 2, 2026.",
  createAccount: "Create an account",
};
