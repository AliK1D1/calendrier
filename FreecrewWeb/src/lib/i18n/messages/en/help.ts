import type { Messages } from "../fr";

/** Help page (/aide), the App Store support URL. Must stay as true as the French version. */
export const help: Messages["help"] = {
  metaTitle: "Help and contact",
  metaDescription: "Need help with Freecrew? Frequent questions and the email to reach us.",
  back: "Home",
  title: "Help and contact",
  intro:
    "A question, a bug or an idea? Check the frequent questions first. Otherwise, write to us: we read every email.",

  contactTitle: "Write to us",
  contactText: "Freecrew is made by a student, not a big team: an answer can take a few days.",
  contactSubject: "Freecrew help",
  contactButton: "Send an email",
  contactTips:
    "For a bug, tell us which device (iPhone, Android, computer) and what you were doing. A screenshot helps a lot.",
  contactMissing: "The contact address is not online yet. Check this page again soon.",

  faqTitle: "Frequent questions",
  faq: [
    {
      q: "Is Freecrew free?",
      a: "Yes. It is a free student project with no ads, on the website and in the mobile app.",
    },
    {
      q: "How do I invite my friends?",
      a: "Create a group in the Groups tab, then send the invite link to your friends. They create their account and join the group by opening the link.",
    },
    {
      q: "How do I import my class schedule?",
      a: "In Schedule, enter your classes by hand or import an .ics file (Omnivox, Google Calendar, Outlook…). You can also connect Outlook or Google Calendar in Profile.",
    },
    {
      q: "Why does Freecrew find no time?",
      a: "Everyone must be free long enough, travel included. Check that every member entered their schedule and places, or try a shorter length or another week.",
    },
    {
      q: "I forgot my password.",
      a: "Write to us from your account's email address and we will help you get back in.",
    },
    {
      q: "How do I delete my account and my data?",
      a: "Write to us from your account's email address. Your account and all your data (schedule, places, groups, plans) are then deleted for good.",
    },
    {
      q: "Who can see my data?",
      a: "Only the members of your groups, and only what is needed to find a time. Everything is explained on the About page.",
    },
  ],

  privacyTitle: "Your data",
  privacyText: "What is kept, who can see it and where it goes: it is all on the About page.",
  privacyLink: "Read the About page",
};
