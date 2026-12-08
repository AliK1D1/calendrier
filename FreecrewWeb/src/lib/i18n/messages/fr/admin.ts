/** Panel admin (/admin), visible seulement par les administrateurs de Freecrew. */
export const admin = {
  metaTitle: "Panel admin",
  title: "Panel admin",
  intro: "Les chiffres de Freecrew, en lecture seule. Aucun courriel n'est affiché.",
  profileLink: "Ouvrir le panel admin",
  profileLinkHint: "Tu es admin de Freecrew.",
  generated: (when: string) => `Chiffres calculés à ${when}`,
  refresh: "Actualiser",
  showTests: "Inclure les comptes de test",
  hideTests: "Cacher les comptes de test",
  testsNote: (n: number) =>
    `${n} compte${n > 1 ? "s" : ""} de test (@example.com, @floriders.com) ${n > 1 ? "sont exclus" : "est exclu"} des chiffres.`,
  testsIncluded: "Les comptes de test sont inclus dans les chiffres.",
  error: "Impossible de charger les statistiques. La migration 0028 est-elle appliquée ?",

  kpi: {
    users: "Comptes",
    new7: "Nouveaux (7 jours)",
    new30: "Nouveaux (30 jours)",
    active7: "Actifs (7 jours)",
    active30: "Actifs (30 jours)",
    onboarded: "Accueil terminé",
    ofUsers: (pct: number) => `${pct} % des comptes`,
  },

  weeklyTitle: "Inscriptions par semaine",
  weeklyHint: "Les 12 dernières semaines, du lundi au dimanche.",
  weekOf: (date: string, n: number) => `Semaine du ${date} : ${n} inscription${n > 1 ? "s" : ""}`,

  sourcesTitle: "D'où viennent les gens",
  sourcesHint:
    "Ajoute ?src=… à ton lien (bio Instagram, affiche…) : chaque compte créé après avoir suivi ce lien est compté ici.",
  sourceUnknown: "Direct ou inconnu",
  sourcesEmpty: "Aucun compte pour l'instant.",
  linkExamples: "Liens à copier",

  groupsTitle: "Groupes",
  groups: {
    total: "Groupes créés",
    withFriends: "Avec au moins 2 membres",
    usersInGroup: "Comptes dans un groupe",
  },

  plansTitle: "Plans",
  plans: {
    total: "Plans proposés",
    last30: "Proposés (30 jours)",
    upcoming: "À venir",
    yesVotes: "Réponses « oui »",
  },

  featuresTitle: "Fonctions utilisées",
  featuresHint: "Nombre de comptes qui utilisent chaque fonction.",
  features: {
    schedule: "Horaire rempli",
    places: "Lieux enregistrés",
    deadlines: "Examens ou travaux",
    google: "Google Agenda",
    outlook: "Outlook",
    subscriptions: "Calendriers abonnés",
    push: "Notifications (app mobile)",
  },

  reportsTitle: "Signalements",
  reportsHint:
    "Membres signalés depuis un groupe (règle 1.2 de l'App Store). Réponds dans les 24 heures : écris à la personne, ou supprime le compte dans Supabase s'il le faut.",
  reportsEmpty: "Aucun signalement.",
  reportsError: "Signalements indisponibles (migration 0029 pas encore appliquée ?).",
  reportsBy: (name: string) => `par ${name}`,
  reportsIn: (group: string) => `dans « ${group} »`,
  reportsTotal: (n: number) => `${n} signalement${n > 1 ? "s" : ""} en tout`,

  recentTitle: "Derniers comptes créés",
  recent: {
    user: "Compte",
    created: "Créé",
    lastSeen: "Vu",
    source: "Source",
    groups: "Groupes",
    never: "jamais",
    test: "test",
    notOnboarded: "accueil pas fini",
  },
  recentEmpty: "Aucun compte pour l'instant.",
};
