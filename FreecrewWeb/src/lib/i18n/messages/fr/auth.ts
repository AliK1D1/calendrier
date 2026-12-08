/** Pages de connexion et de création de compte. */
export const auth = {
  metaTitle: "Connexion · Freecrew",
  title: "Connexion",
  description: "Connecte-toi avec ton courriel et ton mot de passe.",
  email: "Adresse courriel",
  emailPlaceholder: "toi@exemple.ca",
  password: "Mot de passe",
  signIn: "Se connecter",
  noAccount: "Pas encore de compte ?",
  createAccount: "Créer un compte",
  /** Lien vers /a-propos sous les écrans de connexion et d'inscription (App Store 5.1.1). */
  privacyLink: "Politique de confidentialité",
  created: "Compte créé ! Tu peux maintenant te connecter.",
  accountDeleted: "Ton compte et toutes tes données ont été supprimés.",
  createdConfirm:
    "Compte créé, mais Supabase demande encore une confirmation par courriel : l'administrateur de l'app doit désactiver « Confirm email » (voir le README).",
  errors: {
    config:
      "La connexion n'est pas encore configurée (variables Supabase manquantes). Voir le README.",
    lien: "La connexion n'a pas abouti. Réessaie.",
    courriel: "Adresse courriel invalide.",
    limite: "Trop de tentatives en peu de temps. Réessaie dans quelques minutes.",
    motdepasse: "Courriel ou mot de passe incorrect.",
    essais: "Trop d'essais de mot de passe. Attends 15 minutes avant de réessayer.",
    confirmer:
      "Ce compte n'est pas encore confirmé. Demande à l'administrateur de l'app de le confirmer.",
    echec: "La connexion n'a pas abouti. Réessaie.",
  } as Record<string, string>,
  forgotLink: "Mot de passe oublié ?",
  reset: {
    metaTitle: "Mot de passe oublié · Freecrew",
    title: "Mot de passe oublié",
    description:
      "Entre le courriel de ton compte. On t'envoie un lien pour choisir un nouveau mot de passe.",
    send: "Envoyer le lien",
    sent: "Si un compte existe avec ce courriel, un lien vient d'être envoyé. Regarde aussi dans tes indésirables. Le lien marche une heure.",
    back: "Retour à la connexion",
    newMetaTitle: "Nouveau mot de passe · Freecrew",
    newTitle: "Nouveau mot de passe",
    newDescription: "Choisis ton nouveau mot de passe.",
    newPassword: "Nouveau mot de passe",
    save: "Enregistrer le mot de passe",
    done: "C'est fait : ton mot de passe est changé. Utilise-le la prochaine fois que tu te connectes, sur le site comme dans l'app.",
    goHome: "Aller à l'accueil",
    expired:
      "Ce lien a expiré ou a déjà servi. Demande un nouveau lien, puis ouvre-le sur le même appareil.",
    askAgain: "Demander un nouveau lien",
    errors: {
      courriel: "Adresse courriel invalide.",
      limite: "Trop de demandes en peu de temps. Réessaie dans une heure.",
      motdepasse:
        "Mot de passe trop faible : au moins 8 caractères, avec une majuscule, une minuscule et un chiffre.",
      confirmation: "Les deux mots de passe ne sont pas identiques.",
      pareil: "Choisis un mot de passe différent de l'ancien.",
      echec: "Ça n'a pas marché. Réessaie.",
    } as Record<string, string>,
  },
  signup: {
    metaTitle: "Créer un compte · Freecrew",
    title: "Créer un compte",
    description: "Choisis un nom d'utilisateur et un mot de passe. Aucun courriel à ouvrir.",
    username: "Nom d'utilisateur",
    usernameHint: "3 à 20 caractères : lettres minuscules, chiffres, « _ » ou « . ».",
    password: "Mot de passe",
    passwordHint: "Au moins 8 caractères, avec une majuscule, une minuscule et un chiffre.",
    confirm: "Confirmer le mot de passe",
    submit: "Créer mon compte",
    haveAccount: "Déjà un compte ?",
    signIn: "Se connecter",
    rules: {
      court: "8 caractères minimum",
      majuscule: "une majuscule",
      minuscule: "une minuscule",
      chiffre: "un chiffre",
      pareil: "les deux mots de passe sont identiques",
    },
    errors: {
      config:
        "La création de compte n'est pas encore configurée (variables Supabase manquantes). Voir le README.",
      courriel: "Adresse courriel invalide.",
      nom: "Nom d'utilisateur invalide : 3 à 20 caractères, lettres minuscules, chiffres, « _ » ou « . », sans commencer par « _ » ou « . ».",
      motdepasse:
        "Mot de passe trop faible : au moins 8 caractères, avec une majuscule, une minuscule et un chiffre.",
      confirmation: "Les deux mots de passe ne sont pas identiques.",
      pris: "Ce nom d'utilisateur est déjà pris. Choisis-en un autre.",
      existe: "Un compte existe déjà avec ce courriel. Connecte-toi plutôt.",
      limite: "Trop de comptes créés en peu de temps. Réessaie dans une heure.",
      echec: "La création du compte n'a pas abouti. Réessaie.",
    } as Record<string, string>,
  },
};
