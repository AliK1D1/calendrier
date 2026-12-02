/**
 * Page d'aide (/aide), publique : c'est l'URL d'assistance donnée à l'App Store. Les réponses
 * doivent rester vraies : si une fonction change (ex. bouton « Supprimer mon compte »),
 * corriger la réponse ici et en anglais.
 */
export const help = {
  metaTitle: "Aide et contact",
  metaDescription:
    "Besoin d'aide avec Freecrew ? Les questions fréquentes et le courriel pour nous écrire.",
  back: "Accueil",
  title: "Aide et contact",
  intro:
    "Une question, un bogue ou une idée ? Regarde d'abord les questions fréquentes. Sinon, écris-nous : on lit tous les courriels.",

  contactTitle: "Nous écrire",
  contactText:
    "Freecrew est fait par un étudiant, pas par une grosse équipe : la réponse peut prendre quelques jours.",
  contactSubject: "Aide Freecrew",
  contactButton: "Écrire un courriel",
  contactTips:
    "Pour un bogue, dis-nous sur quel appareil (iPhone, Android, ordi) et ce que tu faisais. Une capture d'écran aide beaucoup.",
  contactMissing: "L'adresse de contact n'est pas encore en ligne. Reviens bientôt sur cette page.",

  faqTitle: "Questions fréquentes",
  faq: [
    {
      q: "Freecrew est-il gratuit ?",
      a: "Oui. C'est un projet étudiant, gratuit et sans publicité, sur le site comme dans l'app mobile.",
    },
    {
      q: "Comment j'invite mes amis ?",
      a: "Crée un groupe dans l'onglet Groupes, puis envoie le lien d'invitation à tes amis. Ils créent leur compte et rejoignent le groupe en ouvrant le lien.",
    },
    {
      q: "Comment j'importe mon horaire de cours ?",
      a: "Dans Horaire, entre tes cours à la main ou importe un fichier .ics (Omnivox, Google Agenda, Outlook…). Tu peux aussi connecter Outlook ou Google Agenda dans Profil.",
    },
    {
      q: "Pourquoi Freecrew ne trouve aucun moment ?",
      a: "Il faut que tout le monde soit libre assez longtemps, trajet compris. Vérifie que chaque membre a entré son horaire et ses lieux, ou essaie une durée plus courte ou une autre semaine.",
    },
    {
      q: "J'ai oublié mon mot de passe.",
      a: "Écris-nous à partir de l'adresse courriel de ton compte et on va t'aider à retrouver l'accès.",
    },
    {
      q: "Comment supprimer mon compte et mes données ?",
      a: "Écris-nous à partir de l'adresse courriel de ton compte. Ton compte et toutes tes données (horaire, lieux, groupes, plans) sont alors effacés pour de bon.",
    },
    {
      q: "Qui peut voir mes données ?",
      a: "Seulement les membres de tes groupes, et seulement ce qu'il faut pour trouver un moment. Tout est expliqué sur la page À propos.",
    },
  ],

  privacyTitle: "Tes données",
  privacyText: "Ce qui est gardé, qui peut le voir et où ça va : tout est sur la page À propos.",
  privacyLink: "Lire la page À propos",
};
