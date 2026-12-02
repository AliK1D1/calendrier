/**
 * Page « À propos » (/a-propos), publique. Tout ce qui est dit sur les données doit rester
 * vrai : chaque affirmation correspond au code (RLS dans supabase/setup.sql, appels externes
 * dans src/lib/travel, src/lib/geocoding, src/lib/outlook, migration 0023 pour Expo). Si un
 * service change, corriger ce texte aussi (et l'anglais).
 * Suppression du compte : delete_my_account() (migration 0026). Contact : CONTACT_EMAIL (src/lib/contact.ts).
 */
export const about = {
  metaTitle: "À propos et tes données",
  metaDescription:
    "Ce qu'est Freecrew, comment ça marche, quelles données sont gardées, qui peut les voir et où elles vont.",
  back: "Accueil",
  title: "À propos de Freecrew",
  intro:
    "Freecrew aide un groupe d'amis à trouver des moments pour se voir qui marchent pour vrai : l'app compare vos horaires, tient compte du temps de trajet de chacun et propose un moment et un endroit réalistes. C'est un projet étudiant, gratuit, fait au Québec.",

  howTitle: "Comment ça marche",
  how: [
    {
      title: "Ton horaire",
      text: "Tu entres tes cours, ton travail et tes activités, à la main ou en important un fichier .ics (Omnivox, Google Agenda, Outlook…).",
    },
    {
      title: "Tes lieux",
      text: "Tu ajoutes les endroits où tu vas souvent (maison, cégep, job). Ils servent à calculer les trajets.",
    },
    {
      title: "Ton groupe",
      text: "Tu crées un groupe et tu partages le lien d'invitation avec tes amis.",
    },
    {
      title: "Un moment réaliste",
      text: "Freecrew cherche les moments où tout le monde est libre assez longtemps, trajet compris, et propose un lieu. Le groupe vote, puis le plan est confirmé.",
    },
  ],
  howMore:
    "Freecrew peut aussi te proposer des séances d'étude avant tes examens et tes travaux, en évitant tes cours et tes sorties.",

  creatorTitle: "Qui fait Freecrew",
  creatorName: "Ali",
  creatorRole: "Celui qui code Freecrew",
  creatorText: [
    "Salut, moi c'est Ali, étudiant au cégep. Freecrew est parti d'un problème niaiseux : trouver un moment pour voir mes amis, ça prenait 40 textos et on finissait souvent par rien faire.",
    "Les autres apps te disent juste quand t'es libre. Genre, j'ai une pause d'une heure au cégep ? Propose-moi pas d'aller chill avec mon ami à Montréal, j'ai pas le temps.",
    "Fait que j'ai fait Freecrew : l'app regarde l'horaire de tout le monde et le trajet de chacun, puis te propose un moment qui marche pour vrai. Bref, moins de textos, plus de sorties.",
  ],
  creatorSignoff: "À la prochaine sortie,",

  dataTitle: "Tes données, en clair",
  dataIntro:
    "Voici exactement ce que Freecrew garde, qui peut le voir et quels services le reçoivent. Pas de jargon de contrat : seulement ce que le code fait vraiment.",

  promisesTitle: "En bref",
  promises: [
    "Aucune publicité, et tes données ne sont jamais vendues ni partagées pour faire de la pub.",
    "Aucun outil de statistiques ni de pistage (pas de Google Analytics, pas de pixel Facebook).",
    "Ton mot de passe n'est jamais visible, même pour nous : il est gardé haché par Supabase.",
    "Tout passe par une connexion chiffrée (HTTPS).",
    "Ton courriel n'est jamais montré aux autres membres.",
  ],

  storedTitle: "Ce qui est gardé",
  stored: [
    {
      label: "Ton compte",
      text: "Courriel, nom d'utilisateur, nom affiché et mot de passe (haché).",
    },
    {
      label: "Ton horaire",
      text: "Tes blocs (titre, jour, heures, lieu), tes disponibilités ajoutées à la main et les événements de tes calendriers abonnés.",
    },
    {
      label: "Tes lieux",
      text: "Le nom et la position (latitude, longitude) des lieux que tu ajoutes, dont ta maison si tu l'indiques.",
    },
    {
      label: "Tes groupes et plans",
      text: "Les groupes dont tu fais partie, les plans proposés et tes votes.",
    },
    {
      label: "Tes préférences",
      text: "Mode de transport, heures où tu ne sors pas, préférences d'étude, examens et travaux à venir.",
    },
    {
      label: "Si tu connectes Outlook ou Google Agenda",
      text: "L'adresse du compte, les agendas choisis, un jeton d'accès chiffré (AES-256), et pour les 8 prochaines semaines le titre, le début et la fin de tes événements occupés. Jamais leur lieu, leur description ni leurs invités. Si tu choisis où a lieu un titre (« Chimie » → ton cégep), l'app retient ce choix.",
    },
    {
      label: "Si tu utilises l'app mobile",
      text: "Un jeton de notification de ton téléphone, pour t'envoyer les rappels.",
    },
  ],
  storedNote:
    "Tes couleurs et ton thème (clair, sombre) restent sur ton appareil seulement. Les témoins (cookies) servent seulement à garder ta session ouverte et à retenir ta langue.",

  whoTitle: "Qui peut voir quoi",
  who: [
    {
      label: "Toi",
      text: "Tout ce qui est à toi.",
    },
    {
      label: "Les membres de tes groupes",
      text: "Ton nom, quand tu es occupé·e et où, tes lieux et tes votes. Par défaut, le titre de tes blocs est caché : ils voient seulement « Occupé » (réglage dans Profil, Confidentialité).",
    },
    {
      label: "Seulement toi, jamais le groupe",
      text: "Tes examens et travaux, tes préférences d'étude, tes connexions Outlook et Google Agenda (et le titre de leurs événements : le groupe voit seulement « Occupé »), les liens de tes calendriers abonnés et ton courriel.",
    },
    {
      label: "Tout le monde d'autre",
      text: "Rien. Une personne qui n'est pas dans ton groupe ne voit aucune de tes données.",
    },
  ],
  whoNote:
    "Ces règles sont appliquées par la base de données elle-même (Row Level Security), pas seulement par l'interface : même en contournant le site, personne ne peut lire les données d'un groupe dont il ne fait pas partie.",

  whereTitle: "Où vont tes données",
  whereIntro:
    "Freecrew n'a pas ses propres serveurs : il s'appuie sur ces services. Chacun reçoit seulement ce qui est écrit ici.",
  where: [
    {
      name: "Supabase",
      role: "Base de données et comptes",
      text: "Toutes les données de la liste plus haut. Hébergée chez Amazon Web Services en Oregon (États-Unis), chiffrée sur disque.",
    },
    {
      name: "Vercel",
      role: "Hébergement du site",
      text: "Fait tourner le site (entreprise américaine). Tes requêtes y passent, comme pour n'importe quel site web.",
    },
    {
      name: "OpenStreetMap (Nominatim)",
      role: "Recherche d'adresses",
      text: "Le texte que tu tapes pour chercher un lieu. La recherche passe par notre serveur, donc ton adresse IP n'est pas envoyée.",
    },
    {
      name: "OpenStreetMap (carte)",
      role: "Images de la carte",
      text: "Ton navigateur télécharge les images de la carte directement chez OpenStreetMap, qui voit donc ton adresse IP et la zone affichée. Sur iPhone, l'app mobile utilise plutôt la carte d'Apple.",
    },
    {
      name: "OpenRouteService et Google Maps (Routes)",
      role: "Temps de trajet",
      text: "Seulement des coordonnées de départ et d'arrivée, et l'heure, pour calculer un trajet (et « Pars à … » pour les plans). Envoyé par notre serveur : ni ton nom, ni ton courriel, ni ton adresse IP.",
    },
    {
      name: "Microsoft (Outlook)",
      role: "Seulement si tu le connectes",
      text: "Freecrew lit ton calendrier en lecture seule, sans jamais rien y écrire. Tu peux déconnecter Outlook à tout moment dans Profil.",
    },
    {
      name: "Google (Google Agenda)",
      role: "Seulement si tu le connectes",
      text: "Freecrew lit tes événements en lecture seule (titre, début, fin) pour remplir ton horaire, sans jamais rien écrire dans ton agenda. Ces données servent seulement à ça : elles ne sont ni vendues, ni partagées, ni utilisées pour de la publicité ou pour entraîner de l'IA. Tu peux déconnecter Google Agenda à tout moment dans Profil (tout est effacé), et retirer l'accès dans ton compte Google.",
    },
    {
      name: "Calendriers abonnés (.ics)",
      role: "Seulement si tu en ajoutes",
      text: "Notre serveur télécharge le lien que tu as donné pour lire tes événements. Rien n'est envoyé à ce site.",
    },
    {
      name: "Expo (avec Apple et Google)",
      role: "Notifications de l'app mobile",
      text: "Le jeton de ton téléphone et le texte de la notification (par exemple le moment d'un plan), le temps de te l'envoyer.",
    },
  ],

  controlTitle: "Ce que tu contrôles",
  control: [
    "Modifier ou supprimer tes blocs, tes lieux et tes disponibilités quand tu veux.",
    "Cacher ou montrer le titre de tes blocs au groupe (Profil, Confidentialité).",
    "Quitter un groupe : tu disparais de ses calculs.",
    "Déconnecter Outlook ou Google Agenda, ou retirer un calendrier abonné : leurs événements sont effacés de l'app.",
  ],

  keepTitle: "Combien de temps on garde tes données",
  keep: [
    "Tes données sont gardées tant que ton compte existe, parce que l'app en a besoin pour marcher. Il n'y a pas d'effacement automatique après un certain temps : un vieux plan ou un bloc passé reste là jusqu'à ce que tu l'effaces ou que tu supprimes ton compte.",
    "Les événements d'Outlook, de Google Agenda et de tes calendriers abonnés sont remplacés au complet à chaque mise à jour : les anciennes copies ne sont pas gardées.",
    "Au plus 10 jetons de notification sont gardés par compte (un par téléphone) : les plus vieux sont effacés.",
    "Quand tu supprimes ton compte, tout est effacé tout de suite.",
  ],

  deleteTitle: "Supprimer ton compte",
  deleteHow:
    "Sur le site, va dans Profil, tout en bas : « Supprimer mon compte ». Dans l'app mobile, c'est dans l'onglet Profil, sous « Se déconnecter ». Tu confirmes, et c'est fait.",
  deleteWhat: [
    "Ton compte et tout ce qui est à toi sont effacés tout de suite et pour de bon : horaire, lieux, disponibilités, examens et travaux, préférences, votes, connexions Outlook et Google Agenda (et leurs jetons), calendriers abonnés et jetons de notification.",
    "Les plans que tu as proposés sont effacés pour tout le monde, avec leurs votes.",
    "Les groupes que tu as créés continuent sans toi : un autre membre en devient l'admin. Un groupe est effacé seulement si tu en étais le dernier membre.",
    "Il n'y a pas de délai pour changer d'idée : on ne peut pas récupérer un compte supprimé.",
    "L'accès donné à Google ou à Microsoft n'est pas retiré de leur côté : tu peux le retirer dans les réglages de ton compte Google ou Microsoft.",
  ],

  contactTitle: "Nous joindre",
  contactText:
    "Une question sur tes données, une demande pour les voir, les corriger ou les effacer, ou un problème ? Écris-nous :",
  contactNone:
    "L'adresse de contact n'est pas encore affichée ici. En attendant, passe par la page d'aide.",
  contactOfficer:
    "Le responsable de la protection des renseignements personnels de Freecrew est Ali, celui qui code l'app.",
  contactHelp: "Page d'aide",

  limitsTitle: "Ce qu'on ne promet pas",
  limits: [
    "Freecrew est un projet étudiant, pas une entreprise : il n'y a pas d'équipe de sécurité 24 h sur 24.",
    "Les données sont gardées aux États-Unis (Supabase, Vercel), pas au Canada.",
    "Le lien d'un calendrier abonné (.ics) est gardé tel quel : toi seul·e peux le lire, mais il n'est pas chiffré à part.",
  ],

  updated: "Dernière mise à jour : 2 décembre 2026.",
  createAccount: "Créer un compte",
};
